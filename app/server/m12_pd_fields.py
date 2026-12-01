# หัวข้อเพิ่มเติมในการตอบกลับของ PD: ตั้งที่หน้า "ตั้งค่าหัวข้อตอบกลับ" (ใส่รหัส) · ทุกคนเห็นชุดเดียวกัน
PDR_PIN = (os.environ.get("PDR_PIN") or "0000").strip()
PDR_FIELDS_PATH = DATA_DIR / "pdr_fields.json"


def pdr_fields() -> list:
    try:
        L = json.loads(PDR_FIELDS_PATH.read_text(encoding="utf-8"))
        return [x for x in L if isinstance(x, dict) and x.get("label")] if isinstance(L, list) else []
    except (OSError, ValueError):
        return []


@app.get("/api/pdr/fields")
def api_pdr_fields():
    return {"fields": pdr_fields()}


@app.post("/api/pdr/fields")
async def api_pdr_fields_save(request: Request):
    d = await request.json()
    if str(d.get("pin") or "") != PDR_PIN:
        raise HTTPException(403, "รหัสไม่ถูกต้อง")
    if d.get("check"):
        return {"ok": True, "fields": pdr_fields()}
    out, seen = [], set()
    for x in (d.get("fields") or [])[:20]:
        lab = _clean(str((x or {}).get("label") or ""))[:60].strip()
        if not lab or lab.lower() in seen:
            continue
        seen.add(lab.lower())
        out.append({"label": lab, "hint": _clean(str((x or {}).get("hint") or ""))[:120].strip(),
                    "type": "date" if (x or {}).get("type") == "date" else "line" if (x or {}).get("type") == "line" else "text"})
    PDR_FIELDS_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = PDR_FIELDS_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(PDR_FIELDS_PATH)
    return {"ok": True, "fields": out}


