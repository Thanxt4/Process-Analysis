# ---------------------------------------------------------------- แก้ไขหัวข้อ Checklist (ต้องใช้รหัส EDIT_PIN)
def _check_edit_pin(pin: str):
    if str(pin or "") != EDIT_PIN:
        raise HTTPException(403, "รหัสแก้ไขไม่ถูกต้อง")


@app.post("/api/admin/check")
async def api_admin_check(request: Request):
    data = await request.json()
    _check_edit_pin(data.get("pin"))
    # หน้าแก้ไข: แสดงหัวข้อที่ซ่อนไว้ (paused) ด้วย เพื่อให้กดเปิดกลับได้
    cur = round_of(now()).isoformat()
    zs = [{**z, "deck": zone_deck(z), "items": [{**it, "_off": "" if it.get("paused") else item_off_reason(it, cur)}
                                                for it in z["items"] if not it.get("hidden") or it.get("paused")]}
          for z in fac_zones() if not z.get("hidden")]
    return {"ok": True, "zones": zs, "factory": cur_fac()}


@app.post("/api/admin/users")
async def api_admin_users(request: Request):
    """รายชื่อบัญชี (สำหรับเลือกผู้รับผิดชอบพื้นที่ในหน้าแก้ไขหัวข้อ) · ต้องใส่รหัสแก้ไข"""
    data = await request.json()
    _check_edit_pin(data.get("pin"))
    with db() as con:
        rows = con.execute("SELECT emp_id, name, dept, factory FROM users WHERE active=1 ORDER BY name").fetchall()
    return {"users": [{"emp": r["emp_id"], "name": r["name"], "dept": r["dept"] or "", "factory": r["factory"] or FAC_DEFAULT} for r in rows]}


@app.post("/api/admin/areas")
async def api_admin_save(request: Request):
    global AREAS, ITEM_MAP
    data = await request.json()
    _check_edit_pin(data.get("pin"))
    new_zones = data.get("zones")
    if not isinstance(new_zones, list) or (not new_zones and cur_fac() == FAC_DEFAULT):
        raise HTTPException(400, "ข้อมูลไม่ถูกต้อง")

    fac = cur_fac()  # แก้ได้เฉพาะ Checklist ของโรงงานตัวเอง · ของโรงงานอื่นคงไว้ตามเดิม
    others = [z for z in AREAS["zones"] if zone_fac(z) != fac]
    old_zones = {z["id"]: z for z in AREAS["zones"] if zone_fac(z) == fac}
    old_items = {it["id"]: it for z in old_zones.values() for it in z["items"]}
    used_ids = {z["id"] for z in AREAS["zones"]} | {it["id"] for z in AREAS["zones"] for it in z["items"]} \
        | {c.get("id") for z in AREAS["zones"] for c in z.get("citems") or []}
    result, seen_zone = [], set()

    def new_id(prefix):
        while True:
            i = prefix + uuid.uuid4().hex[:6]
            if i not in used_ids:
                used_ids.add(i)
                return i

    for z in new_zones:
        name = str(z.get("name") or "").strip()[:60]
        if not name:
            raise HTTPException(400, "ชื่อพื้นที่ห้ามว่าง")
        zid = z.get("id") if z.get("id") in old_zones else new_id("Z")
        seen_zone.add(zid)
        items, seen_item = [], set()
        for it in z.get("items") or []:
            iname = str(it.get("name") or "").strip()[:200]
            if not iname:
                continue
            is_new = it.get("id") not in old_items
            iid = it.get("id") if not is_new else new_id("A")
            base = dict(old_items.get(iid, {}))
            base.pop("hidden", None)
            no = str(it.get("no") if it.get("no") is not None else "").strip()[:8]
            base.update({"id": iid, "no": int(no) if no.isdigit() else (no or "-"), "name": iname})
            proc = str(it.get("proc") or "").strip()
            proc = PROC_RENAME_V3.get(proc, proc) if proc not in process_tags() else proc  # หน้าแก้ไขที่เปิดค้างไว้ก่อนอัปเดต ส่งชื่อป้ายเดิมมา → ใช้ชื่อใหม่ (ไม่หลุดป้าย)
            if proc in process_tags() and not base.get("extra"):
                base["proc"] = proc  # ป้ายกระบวนการ เช่น จุดเตรียม / บรรจุ
            else:
                base.pop("proc", None)
            guide = str(it.get("guide") or "").replace("\r", "").strip()[:1500]  # วิธีตรวจ / จุดที่ต้องดู (หน้างานเห็นในฟอร์ม)
            if guide and not base.get("extra"):
                base["guide"] = guide
            else:
                base.pop("guide", None)
            cust = _cust_norm(it.get("cust"))
            if cust and not base.get("extra"):
                base["cust"] = cust  # Checklist ของลูกค้า · both = ทั้งสองลูกค้า (ไม่ระบุ = ไม่มีลูกค้า)
            else:
                base.pop("cust", None)
            if "pilot" in it:  # ★ หัวข้อทดลอง: แสดงใน Dashboard แต่ยังไม่นับใน %
                if it.get("pilot") and not base.get("extra"):
                    base["pilot"] = True
                else:
                    base.pop("pilot", None)
            if "qty" in it:  # ช่องนับจำนวน (เช่น วัตถุดิบ Delay แยกห้อง)
                q = clean_qty_cfg(it.get("qty"))
                if q and not base.get("extra"):
                    base["qty"] = q
                else:
                    base.pop("qty", None)
            # ซ่อนหัวข้อชั่วคราว: ไม่แสดงในฟอร์ม/Dashboard แต่ข้อมูลย้อนหลังยังอยู่ · เปิดกลับได้
            cur_rd = round_of(now()).isoformat()
            offs = [list(x) for x in (base.get("offs") or []) if isinstance(x, (list, tuple)) and len(x) == 2]
            was = bool(old_items.get(iid, {}).get("paused"))
            if it.get("paused") and not base.get("extra"):
                base["paused"] = base["hidden"] = True
                if not was:
                    offs.append([cur_rd, ""])
            else:
                base.pop("paused", None)
                if offs and not offs[-1][1]:
                    end = (round_of(now()) - timedelta(days=1)).isoformat()
                    if end < offs[-1][0]:
                        offs.pop()
                    else:
                        offs[-1][1] = end
            if offs:
                base["offs"] = offs
            else:
                base.pop("offs", None)
            if is_new:
                base["added"] = round_of(now()).isoformat()
            base.pop("_off", None)
            if not base.get("paused"):
                _heal_items([base], cur_rd)  # แสดงในหน้าแก้ไข + ไม่ได้ซ่อน → ต้องขึ้นในฟอร์ม
            items.append(base)
            seen_item.add(iid)
        # รายการเดิมที่ถูกลบ → ซ่อนไว้ (ไม่หายจากข้อมูลย้อนหลัง)
        if zid in old_zones:
            for it in old_zones[zid]["items"]:
                if it["id"] not in seen_item:
                    items.append({**it, "hidden": True, "removed": it.get("removed") or round_of(now()).isoformat()})
        # ทุกพื้นที่มีหัวข้อเพิ่มเติมท้ายสุด
        active = [i for i in items if not i.get("hidden")]
        if any(not i.get("extra") for i in active) and not any(i.get("extra") for i in active):
            items.append({"id": new_id("X"), "no": "+", "name": "หัวข้อเพิ่มเติม (นอกเหนือ Checklist)",
                          "extra": True, "free": True, "added": round_of(now()).isoformat()})
        # ให้หัวข้อเพิ่มเติมอยู่ท้ายสุดเสมอ
        items.sort(key=lambda i: bool(i.get("extra")))
        zbase = {k: v for k, v in old_zones.get(zid, {}).items() if k not in ("hidden", "items")}
        items = _proc_sort_items(items, process_tags())  # บันทึกแล้วเรียงตามกระบวนการอัตโนมัติ
        zbase.update({"id": zid, "name": name, "owner": str(z.get("owner") or "").strip()[:80], "items": items})
        # Check List ลูกค้า (สำเนาที่ลิงก์กับหัวข้อทั่วไปของพื้นที่นี้) · หัวข้อทั่วไปที่ถูกลบ → สำเนาที่ลิงก์อยู่ถูกตัดด้วย
        valid = {i["id"]: i for i in items if not i.get("extra") and not i.get("removed")}
        cit = clean_citems(z["citems"] if "citems" in z else old_zones.get(zid, {}).get("citems"), valid, new_id)
        if cit:
            zbase["citems"] = cit
        elif "citems" in zbase or "citems" in z:
            zbase["citems"] = []  # เก็บไว้เป็นรายการว่าง (ไม่ให้การคัดลอกครั้งแรกทำซ้ำ)
        if fac != FAC_DEFAULT:
            zbase["factory"] = fac
        if zid not in old_zones and z.get("deck") in DECKS and z.get("deck") != "pc":
            zbase["deck"] = z["deck"]  # พื้นที่ใหม่ที่เพิ่มในกลุ่ม GMP
        resp = [str(x).strip()[:20] for x in (z.get("resp") or []) if str(x).strip()][:12]  # ผู้รับผิดชอบ (บัญชี) → ได้รับแจ้งเตือนถ้ายังไม่ส่ง
        if resp:
            zbase["resp"] = resp
        else:
            zbase.pop("resp", None)
        sub = str(z.get("sub") or "").strip()[:30]  # กลุ่มย่อย เช่น WH → WH1, WH5 ... รวมเป็นการ์ดเดียว
        if sub:
            zbase["sub"] = sub
        else:
            zbase.pop("sub", None)
        result.append(zbase)
    for zid, z in old_zones.items():
        if zid not in seen_zone:
            result.append({**z, "hidden": True, "items": [
                {**it, "removed": it.get("removed") or round_of(now()).isoformat()} if not it.get("hidden") else it
                for it in z["items"]]})

    cfg = {**AREAS, "zones": result + others if fac == FAC_DEFAULT else others + result}
    backup_dir = DATA_DIR / "areas_backup"
    backup_dir.mkdir(exist_ok=True)
    stamp = now().strftime("%Y%m%d_%H%M%S")
    (backup_dir / f"areas_{stamp}.json").write_text(json.dumps(AREAS, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp = AREAS_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(AREAS_PATH)
    AREAS, ITEM_MAP = load_areas()
    return {"ok": True, "zones": visible_zones()}


@app.get("/t/{fn:path}")
def api_thumb(fn: str):
    """รูปย่อ: ถ้ายังไม่มี (รูปเก่าก่อนอัปเดต) จะสร้างให้ครั้งแรกแล้วเก็บไว้ใช้ต่อ"""
    base = UPLOAD_DIR.resolve()
    tp = thumb_path(fn).resolve()
    if base not in tp.parents:
        raise HTTPException(404)
    if not tp.exists() and not make_thumb(fn):
        raise HTTPException(404)
    return FileResponse(tp, media_type="image/jpeg")


def _dir_size(p: Path) -> int:
    return sum(f.stat().st_size for f in p.rglob("*") if f.is_file()) if p.exists() else 0


def _gb(n: int) -> float:
    return round(n / 1024 ** 3, 2)


@app.post("/api/admin/disk")
async def api_admin_disk(request: Request):
    """พื้นที่ดิสก์: ใช้ไปเท่าไหร่ เหลือเท่าไหร่ รูปเก่าสุดวันไหน (ต้องใช้รหัส EDIT_PIN)"""
    data = await request.json()
    _check_edit_pin(data.get("pin"))

    def calc():
        du = shutil.disk_usage(DATA_DIR)
        days = sorted(d.name for d in UPLOAD_DIR.iterdir() if d.is_dir() and re.match(r"^\d{4}-\d{2}-\d{2}$", d.name))
        return {
            "disk_total_gb": _gb(du.total), "disk_free_gb": _gb(du.free),
            "disk_used_pct": round(100 * (du.total - du.free) / du.total, 1),
            "uploads_gb": _gb(_dir_size(UPLOAD_DIR)), "slides_gb": _gb(_dir_size(SLIDE_DIR)),
            "upload_days": len(days), "oldest": days[0] if days else None,
            "archive_dir": str(ARCHIVE_DIR), "archived_gb": _gb(_dir_size(ARCHIVE_DIR)),
        }
    return await run_in_threadpool(calc)


@app.post("/api/admin/archive")
async def api_admin_archive(request: Request):
    """ย้ายรูป/วิดีโอที่เก่ากว่า N วันไปเก็บที่ ARCHIVE_DIR (สไลด์ของวันนั้นยังอยู่ครบ เพราะรูปฝังในไฟล์ pptx แล้ว)"""
    data = await request.json()
    _check_edit_pin(data.get("pin"))
    try:
        keep_days = int(data.get("days") or 0)
    except ValueError:
        keep_days = 0
    if keep_days < 30:
        raise HTTPException(400, "ต้องเก็บรูปในเครื่องไว้อย่างน้อย 30 วัน")
    limit = (round_of(now()) - timedelta(days=keep_days)).isoformat()

    def run():
        moved, freed = [], 0
        ARCHIVE_DIR.mkdir(parents=True, exist_ok=True)
        for d in sorted(UPLOAD_DIR.iterdir()):
            if not d.is_dir() or d.name >= limit:
                continue
            try:
                rd = date.fromisoformat(d.name)
            except ValueError:
                continue
            if not all(slide_path(rd, dk).exists() for dk in live_decks()):
                archive_round(rd)  # ทำสไลด์เก็บไว้ก่อนย้ายรูปออก
            size = _dir_size(d)
            dest = ARCHIVE_DIR / d.name
            if dest.exists():
                for f in d.rglob("*"):
                    if f.is_file():
                        t = dest / f.relative_to(d)
                        t.parent.mkdir(parents=True, exist_ok=True)
                        shutil.move(str(f), str(t))
                shutil.rmtree(d, ignore_errors=True)
            else:
                shutil.move(str(d), str(dest))
            moved.append(d.name)
            freed += size
        return {"ok": True, "moved_days": len(moved), "from": moved[0] if moved else None,
                "to": moved[-1] if moved else None, "freed_gb": _gb(freed), "archive_dir": str(ARCHIVE_DIR)}
    return await run_in_threadpool(run)


