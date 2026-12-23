# ---------- HACCP: แผนผังกระบวนการ (flowchart) + จุด CCP ของแต่ละขั้นตอน · เก็บที่ data/haccp.json ----------
HACCP_PIN = (os.environ.get("HACCP_PIN") or os.environ.get("PDR_PIN") or "0000").strip()  # (PDR_PIN = ค่าเดิมที่เคยใช้ร่วมกัน)
HACCP_PATH = DATA_DIR / "haccp.json"
CCP_KEYS = ("no", "step", "hazard", "limit", "monitor", "freq", "action", "verify", "record", "owner")


def haccp_data() -> dict:
    try:
        d = json.loads(HACCP_PATH.read_text(encoding="utf-8"))
        d = d if isinstance(d, dict) else {}
    except (OSError, ValueError):
        d = {}
    tags = process_tags()
    main = [x for x in (d.get("main") or []) if isinstance(x, str) and x] or [t for t in tags if t == "Rawmat"] + [t for t in tags if t != "Rawmat"]  # แผนผัง: เริ่มจาก Rawmat
    raw = d.get("alt") if isinstance(d.get("alt"), list) else [["จุดเตรียม", "บรรจุ"]]   # ทางแยก: จุดเตรียม → บรรจุ โดยตรง
    alt = [list(x[:2]) for x in raw if isinstance(x, (list, tuple)) and len(x) >= 2 and x[0] in main and x[1] in main]
    ccp = d.get("ccp") if isinstance(d.get("ccp"), dict) else {}
    notes = d.get("notes") if isinstance(d.get("notes"), dict) else {}
    # ขั้นตอนที่ผูกกับพื้นที่ (zone) โดยตรง: ห้องเย็น = พื้นที่ "ห้องเย็น PF1" (Checklist ทั้งพื้นที่นั้นอยู่ในขั้นตอนนี้)
    zs = [z for z in visible_zones() if zone_deck(z) != "retort"]
    zmap = d.get("zmap") if isinstance(d.get("zmap"), dict) else {}
    for ck in ("ห้องเย็น1", "ห้องเย็น"):
        if ck in main and ck not in zmap:
            zmap = {**zmap, ck: [z["id"] for z in zs if "ห้องเย็น" in str(z.get("name") or "")]}
    zname = {z["id"]: z.get("name") or "" for z in zs}
    zmap = {k: [i for i in v if i in zname] for k, v in zmap.items() if isinstance(v, list)}
    labels = d.get("labels") if isinstance(d.get("labels"), dict) else {}
    for k, v in zmap.items():
        if v and k not in labels:
            labels[k] = " / ".join(zname[i] for i in v)
    return {"main": main, "alt": alt, "ccp": ccp, "notes": notes, "tags": tags, "zmap": zmap, "labels": labels}


@app.get("/api/haccp")
def api_haccp():
    return haccp_data()


@app.post("/api/haccp")
async def api_haccp_save(request: Request):
    d = await request.json()
    if str(d.get("pin") or "") != HACCP_PIN:
        raise HTTPException(403, "รหัสไม่ถูกต้อง")
    if d.get("check"):
        return {"ok": True}
    cur = haccp_data()
    tags = process_tags()
    if isinstance(d.get("main"), list):
        cur["main"] = [x for x in d["main"] if isinstance(x, str) and x in tags][:20] or list(tags)
    if isinstance(d.get("alt"), list):
        cur["alt"] = [[a, b] for a, b in [tuple(x)[:2] for x in d["alt"] if isinstance(x, (list, tuple)) and len(x) >= 2]
                      if a in cur["main"] and b in cur["main"] and a != b][:20]
    if isinstance(d.get("step"), str) and isinstance(d.get("ccp"), list):   # บันทึกจุด CCP ของขั้นตอนเดียว
        L = []
        for x in d["ccp"][:30]:
            x = x if isinstance(x, dict) else {}
            row = {k: _clean(str(x.get(k) or ""))[:600].strip() for k in CCP_KEYS}
            if any(row.values()):
                row["id"] = str(x.get("id") or uuid.uuid4().hex[:8])[:12]
                L.append(row)
        cur["ccp"][d["step"][:40]] = L
    if isinstance(d.get("step"), str) and isinstance(d.get("note"), str):
        cur["notes"][d["step"][:40]] = _clean(d["note"])[:2000]
    out = {k: cur[k] for k in ("main", "alt", "ccp", "notes")}
    try:
        old = json.loads(HACCP_PATH.read_text(encoding="utf-8"))
        for k in ("zmap", "labels"):
            if isinstance(old.get(k), dict):
                out[k] = old[k]
    except (OSError, ValueError, AttributeError):
        pass
    HACCP_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = HACCP_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(HACCP_PATH)
    return {"ok": True, **haccp_data()}


