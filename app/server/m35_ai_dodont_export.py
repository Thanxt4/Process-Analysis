# ---------- หน้า Results: ส่งออก Excel ไว้ให้ AI สรุป Do / Don't (สิ่งที่พนักงานควรทำ / ไม่ควรทำ) ----------
# ชีต 1 "รายการปัญหา" = ทุกครั้งที่พบปัญหา (ตามที่กรองบนจอ) · ชีต 2 "สรุปต่อหัวข้อ" = รวมต่อหัวข้อ · ชีต 3 "คำสั่งให้ AI"
# คอลัมน์ Do / Don't อยู่ท้ายสุด เว้นว่างไว้ให้ AI เติม (แยกเป็น Bullet ในช่องเดียวกัน)
AI_PROMPT = """คุณคือผู้เชี่ยวชาญด้าน GMP / Process Control ในโรงงานอาหาร
ไฟล์นี้คือรายการปัญหาที่ QC ตรวจพบ (ชีต "รายการปัญหา" = ทุกครั้งที่พบ · ชีต "สรุปต่อหัวข้อ" = รวมต่อหัวข้อ)

ให้ทำ:
1) อ่านรายละเอียดที่พบ สาเหตุ การแก้ไข และ Remark ของแต่ละแถว
2) เติมคอลัมน์ "Do (สิ่งที่ควรทำ)" และ "Don't (สิ่งที่ไม่ควรทำ)" สำหรับพนักงานที่ทำงานในพื้นที่/หัวข้อนั้น
3) ในแต่ละช่องให้เขียนเป็นข้อ ๆ ขึ้นบรรทัดใหม่ทุกข้อ ขึ้นต้นด้วย "• " (3–5 ข้อ สั้น กระชับ ทำได้จริง เข้าใจง่ายสำหรับพนักงานหน้างาน)
4) Do = การกระทำที่ถูกต้องที่ป้องกันไม่ให้ปัญหานี้เกิดซ้ำ · Don't = พฤติกรรมที่ทำให้เกิดปัญหานี้
5) ห้ามแก้ข้อมูลในคอลัมน์อื่น ส่งกลับเป็นตารางเดิม (คอลัมน์เดิมทั้งหมด + Do / Don't ที่เติมแล้ว)
6) ท้ายสุดสรุปภาพรวม: Top 5 Do และ Top 5 Don't ที่สำคัญที่สุดของทุกพื้นที่"""


def _ai_xlsx(start, end, sids):
    import xlsxwriter
    L = api_problems(start, end, 1)["items"]
    by = {x["sid"]: x for x in L}
    L = [by[i] for i in sids if i in by] if sids is not None else L
    L = sorted(L, key=lambda x: (x["deck"] != "gmp", x["zone"], str(x["no"]), x["round"], x["at"]))
    cnt = {}
    for x in L:
        cnt[x["area_id"]] = cnt.get(x["area_id"], 0) + 1
    bio = io.BytesIO()
    wb = xlsxwriter.Workbook(bio, {"in_memory": True})
    H = wb.add_format({"bold": True, "bg_color": "#1D4ED8", "font_color": "#FFFFFF", "border": 1, "text_wrap": True, "valign": "vcenter", "align": "center"})
    HD = wb.add_format({"bold": True, "bg_color": "#15803D", "font_color": "#FFFFFF", "border": 1, "text_wrap": True, "valign": "vcenter", "align": "center"})
    HN = wb.add_format({"bold": True, "bg_color": "#B91C1C", "font_color": "#FFFFFF", "border": 1, "text_wrap": True, "valign": "vcenter", "align": "center"})
    C = wb.add_format({"text_wrap": True, "valign": "top", "border": 1})
    CD = wb.add_format({"text_wrap": True, "valign": "top", "border": 1, "bg_color": "#F0FDF4"})
    CN = wb.add_format({"text_wrap": True, "valign": "top", "border": 1, "bg_color": "#FEF2F2"})

    def sheet(name, cols, rows):
        ws = wb.add_worksheet(name)
        n = len(cols)
        for i, (t, w) in enumerate(cols):
            ws.write(0, i, t, HD if i == n - 2 else HN if i == n - 1 else H)
            ws.set_column(i, i, w)
        ws.set_row(0, 32)
        ws.freeze_panes(1, 0)
        ws.autofilter(0, 0, max(1, len(rows)), n - 1)
        for r, vals in enumerate(rows, start=1):
            for c, v in enumerate(vals + ["", ""]):
                ws.write(r, c, v, CD if c == n - 2 else CN if c == n - 1 else C)
        return ws

    deck = lambda x: "GMP" if x["deck"] == "gmp" else "Process Control"
    who = lambda x: ITEM_MAP.get(x["area_id"], {}).get("owner", "")
    detail = lambda x: "\n".join(t for t in [x["topic"], x["note"]] if str(t or "").strip())
    status = lambda x: "ปิดเคสแล้ว" if (x.get("pdr") or {}).get("closed") else "รอปิดเคส"
    # ชีต 1: ทุกครั้งที่พบปัญหา
    c1 = [("ลำดับ", 6), ("วันที่ (รอบ)", 11), ("เวลา", 7), ("กะ", 5), ("ประเภท", 13), ("Plant", 8), ("พื้นที่", 18), ("กระบวนการ", 14), ("เลขที่", 6),
          ("ปัญหา (หัวข้อ Checklist)", 34), ("รายละเอียดที่พบ", 44), ("สาเหตุ", 28), ("การแก้ไข", 28), ("หมายเหตุ", 18), ("Remark (PD)", 24),
          ("ลูกค้า", 12), ("ผู้ตรวจ", 16), ("ผู้รับแจ้ง", 16), ("PD Supervisor", 16), ("เจ้าของพื้นที่", 20), ("เลขเคส", 15), ("Noti No", 13),
          ("Due date", 11), ("สถานะเคส", 11), ("พบในช่วงนี้ (ครั้ง)", 10), ("Do (สิ่งที่ควรทำ)", 44), ("Don't (สิ่งที่ไม่ควรทำ)", 44)]
    rows1 = [[i, x["round"], (x["at"] or "")[11:16], x.get("shift", ""), deck(x), x.get("plant", ""), x["zone"], x.get("proc", ""), x["no"], x["name"],
              detail(x), x["cause"], x["action"], x.get("remark", ""), x.get("pd_remark", ""), x.get("cust", ""), x["inspector"], x.get("notify_to", ""),
              x.get("supervisor", ""), who(x), x.get("case_code") or x.get("case_no") or "", x.get("noti_no", ""), x.get("due_date", ""), status(x), cnt[x["area_id"]]]
             for i, x in enumerate(L, start=1)]
    sheet("รายการปัญหา", c1, rows1)
    # ชีต 2: รวมต่อหัวข้อ (รายละเอียด/สาเหตุ/การแก้ไขทุกครั้ง แยกเป็นข้อ ๆ)
    G = {}
    for x in L:
        G.setdefault(x["area_id"], []).append(x)
    bul = lambda vals: "\n".join(f"• {v}" for v in dict.fromkeys(str(v).strip().replace("\n", " ") for v in vals if str(v or "").strip()))
    join = lambda vals: ", ".join(dict.fromkeys(str(v).strip() for v in vals if str(v or "").strip()))
    c2 = [("ลำดับ", 6), ("ประเภท", 13), ("พื้นที่", 18), ("กระบวนการ", 14), ("เลขที่", 6), ("ปัญหา (หัวข้อ Checklist)", 34), ("พบ (ครั้ง)", 8),
          ("ช่วงวันที่พบ", 14), ("รายละเอียดที่พบ (ทุกครั้ง)", 50), ("สาเหตุ", 34), ("การแก้ไข", 34), ("Remark (PD)", 28), ("ลูกค้า", 12),
          ("ผู้รับแจ้ง", 18), ("PD Supervisor", 18), ("เจ้าของพื้นที่", 20), ("Do (สิ่งที่ควรทำ)", 44), ("Don't (สิ่งที่ไม่ควรทำ)", 44)]
    grp = sorted(G.values(), key=lambda a: (-len(a), a[0]["deck"] != "gmp", a[0]["zone"], str(a[0]["no"])))
    rows2 = [[i, deck(a[0]), a[0]["zone"], a[0].get("proc", ""), a[0]["no"], a[0]["name"], len(a),
              (a[0]["round"] + (" – " + a[-1]["round"] if a[-1]["round"] != a[0]["round"] else "")), bul(detail(x) for x in a), bul(x["cause"] for x in a),
              bul(x["action"] for x in a), bul(x.get("pd_remark", "") for x in a), join(x.get("cust", "") for x in a),
              join(x.get("notify_to", "") for x in a), join(x.get("supervisor", "") for x in a), who(a[0])] for i, a in enumerate(grp, start=1)]
    sheet("สรุปต่อหัวข้อ", c2, rows2)
    ws = wb.add_worksheet("คำสั่งให้ AI")
    ws.set_column(0, 0, 110)
    ws.write(0, 0, "คัดลอกข้อความด้านล่างไปวางในแชท AI พร้อมแนบไฟล์นี้", wb.add_format({"bold": True, "font_color": "#1D4ED8"}))
    ws.write(1, 0, AI_PROMPT, wb.add_format({"text_wrap": True, "valign": "top"}))
    ws.set_row(1, 260)
    wb.close()
    return bio.getvalue(), len(L)


@app.post("/api/problems/export_ai.xlsx")
async def api_problems_ai_xlsx(request: Request):
    """Results → ปุ่ม Excel ให้ AI สรุป Do / Don't · ส่ง sids ตามที่กรองบนจอ (ไม่ส่ง = ทุกปัญหาในช่วง)"""
    if not await run_in_threadpool(_me, request):
        raise HTTPException(401, "LOGIN_REQUIRED")
    d = await request.json()
    sids = [str(x) for x in d["sids"]][:5000] if isinstance(d.get("sids"), list) else None
    data, n = await run_in_threadpool(_ai_xlsx, d.get("start"), d.get("end"), sids)  # เธรดแยก: ไม่ให้ทั้งเซิร์ฟเวอร์ค้างรอ
    fn = f"DoDont_{d.get('start') or ''}_{d.get('end') or ''}.xlsx"
    return Response(data, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="{fn}"'})
