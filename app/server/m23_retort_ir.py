# ---------------------------------------------------------------- IR (Incident Report) จากหน้า Retort · ช่องตามแบบฟอร์ม Excel "IR Retort" คอลัมน์ D–AM
IR_FIELDS = {  # key: ความยาวสูงสุด
    "nrft": 1, "doc": 20, "market": 20, "irNo": 40, "plant": 10, "prodDate": 10, "prodShift": 2, "repDate": 10, "repShift": 2,
    "checkpoint": 60, "productCode": 40, "shotCode": 60, "qtyHold": 20, "qtyNrft": 20, "line": 40, "problem": 200, "detail": 3000,
    "cause": 3000, "inkNo": 60, "fix": 3000, "decision": 200, "bsk": 60, "by": 60, "approver": 60, "result": 3000, "status": 20,
    "closeDate": 10, "decision2": 200, "otr": 20, "ots": 20, "ncpNo": 60, "remark": 1000, "by3": 60, "approvedBy": 60, "ncpLevel": 20, "trim": 200,
    "lineType": 20,  # ประเภทไลน์ (Cup/Can/Pouch/Spout/Sachet) · ไม่อยู่ในแบบฟอร์ม Excel
}


IR_CODES_STATIC = BASE_DIR / "static" / "ir_codes.json"      # จากไฟล์ Excel (Code Ref)
IR_CODES_CUSTOM = DATA_DIR / "ir_codes_custom.json"           # หน้างานเพิ่มเอง (จาก IR ที่บันทึก)
_IR_CODE_RE = re.compile(r"^[A-Z0-9][A-Z0-9 ._/-]{0,39}$")


def _ir_codes_load(p: Path) -> dict:
    try:
        d = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


def _ir_code_list(v) -> list:
    return [str(c) for c in v] if isinstance(v, list) else ([str(v)] if v else [])


def _ir_codes_learn(x: dict) -> bool:
    """รหัสเอกสาร + ตลาด → โค๊ตผลิตภัณฑ์ ที่ยังไม่มีในระบบ: เพิ่มเข้า ir_codes_custom.json"""
    doc, mk, code = (str(x.get(k) or "").strip().upper() for k in ("doc", "market", "productCode"))
    if not (doc and code and _IR_CODE_RE.match(doc) and _IR_CODE_RE.match(code) and (not mk or _IR_CODE_RE.match(mk))):
        return False
    if code in _ir_code_list((_ir_codes_load(IR_CODES_STATIC).get(doc) or {}).get(mk)):
        return False
    cus = _ir_codes_load(IR_CODES_CUSTOM)
    have = _ir_code_list((cus.get(doc) or {}).get(mk))
    if code in have:
        return False
    cus.setdefault(doc, {})[mk] = have + [code] if have else code  # มีหลายโค๊ต = เก็บเป็นรายการ
    tmp = IR_CODES_CUSTOM.with_suffix(".tmp")
    tmp.write_text(json.dumps(cus, ensure_ascii=False, indent=0), encoding="utf-8")
    tmp.replace(IR_CODES_CUSTOM)
    return True


@app.get("/api/retort/ir/codes")
def api_rt_ir_codes(request: Request):
    """ตารางรหัส: จาก Excel + ที่หน้างานเพิ่มเอง (custom แสดงเพิ่ม ไม่ทับของเดิม)"""
    _rt_auth(request)
    out = _ir_codes_load(IR_CODES_STATIC)
    for doc, m in _ir_codes_load(IR_CODES_CUSTOM).items():
        if isinstance(m, dict):
            out.setdefault(doc, {})
            for mk, code in m.items():
                L = _ir_code_list(out[doc].get(mk))
                L += [c for c in _ir_code_list(code) if c not in L]
                out[doc][mk] = L[0] if len(L) == 1 else L
    return out


def _clean_ir(d: dict) -> dict:
    if not isinstance(d, dict):
        raise HTTPException(400, "ข้อมูลไม่ถูกต้อง")
    rid = str(d.get("id") or "")
    if not re.fullmatch(r"ir[a-z0-9]{6,20}", rid):
        raise HTTPException(400, "รหัสรายการไม่ถูกต้อง")
    out = {"id": rid}
    for k, n in IR_FIELDS.items():
        v = str(d.get(k) if d.get(k) is not None else "").replace("\r", "").strip()
        out[k] = v[:n] if n > 200 else " ".join(v.split())[:n]
    for k in ("prodDate", "repDate", "closeDate"):
        if out[k]:
            try:
                out[k] = date.fromisoformat(out[k]).isoformat()
            except ValueError:
                raise HTTPException(400, "วันที่ไม่ถูกต้อง")
    out["nrft"] = out["nrft"].upper() if out["nrft"].upper() in ("Y", "N") else ""
    for k in ("prodShift", "repShift"):
        out[k] = out[k] if out[k] in ("DS", "NS") else ""
    for k in ("doc", "market", "productCode"):
        out[k] = out[k].upper()
    if not out["repDate"]:
        raise HTTPException(400, "ใส่วันรายงาน")
    if not (out["problem"] or out["detail"]):
        raise HTTPException(400, "ใส่ปัญหา หรือรายละเอียดของปัญหา")
    return out


@app.get("/api/retort/ir")
def api_rt_ir_list(request: Request):
    _rt_auth(request)
    with db() as con:
        rows = con.execute("SELECT data FROM retort_ir ORDER BY created_at DESC LIMIT 2000").fetchall()
    return {"items": [json.loads(r["data"]) for r in rows]}


@app.post("/api/retort/ir")
async def api_rt_ir_save(request: Request):
    _rt_auth(request)
    x = _clean_ir(await request.json())
    ts = int(_time.time() * 1000)
    with db() as con:
        old = con.execute("SELECT data, created_at FROM retort_ir WHERE id=?", (x["id"],)).fetchone()
        o = json.loads(old["data"]) if old else {}
        x["createdAt"] = o.get("createdAt") or ts
        x["createdBy"] = o.get("createdBy") or x["by"]
        # การอนุมัติเปลี่ยนได้เฉพาะผ่าน /approve (หน้าเว็บส่งมาเองไม่ได้)
        x["approvedBy"] = o.get("approvedBy", "") if o.get("approvedAt") else ""
        if o.get("approvedAt"):
            x["approvedAt"] = o["approvedAt"]
        x["updatedAt"] = ts
        con.execute("INSERT INTO retort_ir(id, data, created_at, updated_at) VALUES(?,?,?,?) "
                    "ON CONFLICT(id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at",
                    (x["id"], json.dumps(x, ensure_ascii=False), x["createdAt"], ts))
    try:
        learned = _ir_codes_learn(x)
    except OSError:
        learned = False
    return {"ok": True, "item": x, "learned": learned}


@app.post("/api/retort/ir/{rid}/approve")
async def api_rt_ir_approve(rid: str, request: Request):
    """อนุมัติ / ยกเลิกอนุมัติ IR: {name, undo, pin} — เฉพาะหัวหน้า · ชื่อผู้อนุมัติลงช่อง "อนุมัติโดย" (คอลัมน์ AK)"""
    _rt_auth(request)
    data = await request.json()
    if _rt_role(request) != "sup":
        raise HTTPException(403, "อนุมัติได้เฉพาะหัวหน้า (Supervisor)")
    if APPROVE_PIN and str(data.get("pin") or "").strip() != APPROVE_PIN:
        raise HTTPException(403, "รหัสผู้อนุมัติไม่ถูกต้อง")
    undo = bool(data.get("undo"))
    name = " ".join(str(data.get("name") or "").split())[:60]
    if not undo and not name:
        raise HTTPException(400, "กรุณาใส่ชื่อผู้อนุมัติ")
    ts = int(_time.time() * 1000)
    with db() as con:
        row = con.execute("SELECT data FROM retort_ir WHERE id=?", (rid,)).fetchone()
        if not row:
            raise HTTPException(404, "ไม่พบ IR นี้")
        x = json.loads(row["data"])
        if undo:
            x["approvedBy"] = ""
            x.pop("approvedAt", None)
        else:
            x["approvedBy"], x["approvedAt"] = name, ts
        x["updatedAt"] = ts
        con.execute("UPDATE retort_ir SET data=?, updated_at=? WHERE id=?", (json.dumps(x, ensure_ascii=False), ts, rid))
    return {"ok": True, "item": x}


@app.delete("/api/retort/ir/{rid}")
def api_rt_ir_delete(rid: str, request: Request, pin: str = ""):
    _rt_sup(request, pin or None)
    with db() as con:
        con.execute("DELETE FROM retort_ir WHERE id=?", (rid,))
    return {"ok": True}


