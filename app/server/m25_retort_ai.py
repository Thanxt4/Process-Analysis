# ---------------------------------------------------------------- Retort Analysis: ผู้ช่วย AI (Google Gemini API)
GEMINI_KEY_PATH = DATA_DIR / "gemini_key.txt"
GEMINI_MODELS = [m for m in [os.environ.get("GEMINI_MODEL", "").strip(),
                             "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-flash-latest"] if m]
_gemini_ok_model = {"m": ""}  # จำรุ่นที่เรียกสำเร็จล่าสุด


def gemini_key() -> str:
    k = os.environ.get("GEMINI_API_KEY", "").strip()
    if not k and GEMINI_KEY_PATH.exists():
        k = GEMINI_KEY_PATH.read_text(encoding="utf-8").strip()
    return k


RETORT_AI_SYSTEM = (
    "คุณคือผู้ช่วยวิเคราะห์ปัญหากระบวนการฆ่าเชื้อ (Retort / Thermal process) ของโรงงานอาหารสัตว์เลี้ยงบรรจุกระป๋อง/เพาช์ "
    "ทำงานให้ทีม QC/Process Control ตอบเป็นภาษาไทย กระชับ เป็นข้อ ๆ อ่านง่าย ใช้หัวข้อสั้น ๆ และตัวหนาเฉพาะจุดสำคัญ "
    "วิเคราะห์จากข้อมูลที่ให้มาเท่านั้น อ้างอิงตัวเลข (จำนวนครั้ง, หม้อ, โปรแกรม, กะ, ช่วงวันที่) ทุกครั้งที่สรุป "
    "ถ้าข้อมูลไม่พอให้บอกตรง ๆ ว่าขาดข้อมูลอะไร ห้ามแต่งตัวเลขหรือเหตุการณ์ขึ้นเอง "
    "เมื่อพูดถึงค่าควบคุมของโปรแกรมฆ่าเชื้อ ให้ยึดตามตารางโปรแกรมที่แนบมา และเตือนให้ยืนยันกับเอกสารต้นฉบับ/ผู้รับผิดชอบ Thermal process "
    "เรื่องความปลอดภัยอาหาร (under-process, deviation, การ Hold สินค้า) ให้แนะนำตามหลัก GMP/HACCP และขั้นตอนของโรงงาน ไม่ตัดสินปล่อยสินค้าแทนคน"
)


def _gemini_call(key: str, body: dict) -> dict:
    import urllib.request
    import urllib.error
    models = ([_gemini_ok_model["m"]] if _gemini_ok_model["m"] else []) + [m for m in GEMINI_MODELS if m != _gemini_ok_model["m"]]
    busy = False  # มีรุ่นที่ตอบว่าคนใช้เยอะ
    quota = False  # มีรุ่นที่ตอบว่าใช้เกินโควตา (429)
    for m in models:
        for attempt in range(2):  # รุ่นเดิมลองซ้ำ 1 ครั้งถ้าระบบ AI ยุ่งชั่วคราว
            req = urllib.request.Request(
                f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent",
                data=json.dumps(body).encode("utf-8"),
                headers={"Content-Type": "application/json", "x-goog-api-key": key}, method="POST")
            try:
                with urllib.request.urlopen(req, timeout=90) as r:
                    data = json.loads(r.read().decode("utf-8"))
                _gemini_ok_model["m"] = m
                return {"model": m, "data": data}
            except urllib.error.HTTPError as e:
                try:
                    msg = json.loads(e.read().decode("utf-8")).get("error", {}).get("message", "")
                except Exception:  # noqa
                    msg = ""
                if e.code == 404:  # ไม่มีรุ่นนี้ → ลองรุ่นถัดไป
                    break
                if e.code in (400, 401, 403) and "API key" in msg:
                    raise HTTPException(400, "API Key ของ AI ไม่ถูกต้อง หรือยังไม่เปิดใช้งาน")
                print(f"[ai] {m} -> HTTP {e.code} {msg[:160]}", flush=True)
                if e.code in (429, 500, 502, 503, 504):  # ยุ่ง/เกินโควตาชั่วคราว → รอแล้วลองซ้ำ แล้วค่อยเปลี่ยนรุ่น
                    if e.code == 429:
                        quota = True
                    else:
                        busy = True
                    if attempt == 0 and e.code != 429:
                        _time.sleep(2)
                        continue
                    break
                raise HTTPException(502, f"AI ตอบกลับผิดพลาด (รหัส {e.code}) ลองใหม่อีกครั้ง")
            except urllib.error.URLError as e:
                print(f"[ai] connect error: {e.reason}", flush=True)
                raise HTTPException(502, "เชื่อมต่อ AI ไม่ได้ ตรวจสอบอินเทอร์เน็ตของเครื่อง server")
    if quota and not busy:
        raise HTTPException(429, "ใช้ AI ครบโควตาแล้ว (โควตาฟรีรีเซ็ตเป็นรายนาที/รายวัน) ลองใหม่ภายหลัง")
    if busy or quota:
        raise HTTPException(503, "ตอนนี้ระบบ AI มีผู้ใช้งานมาก ลองใหม่อีกสักครู่")
    raise HTTPException(502, "ไม่พบรุ่น AI ที่ใช้ได้ กรุณาแจ้งผู้ดูแลระบบ")


@app.get("/api/retort/ai/status")
def api_retort_ai_status(request: Request):
    _rt_auth(request)
    return {"configured": bool(gemini_key()),
            "from_env": bool(os.environ.get("GEMINI_API_KEY", "").strip())}


# รูปแบบคำตอบ: JSON → หน้าเว็บวาดเป็นรายงาน (ตัวเลขสรุป · กราฟแท่ง · ตาราง · แผนงาน)
AI_JSON_SPEC = """รูปแบบคำตอบ: ตอบเป็น JSON อย่างเดียว (ไม่มีข้อความอื่นนอก JSON) โครงสร้าง
{"title": "หัวข้อสั้น ๆ ของคำตอบ",
 "summary": "สรุปใจความ 1-2 ประโยค ใช้ **ตัวหนา** เน้นคำสำคัญได้",
 "kpis": [{"label": "ชื่อตัวเลข", "value": "81", "unit": "ครั้ง", "sub": "คำอธิบายสั้น", "tone": "bad|warn|ok|info"}],
 "sections": [ ...ส่วนเนื้อหา เรียงตามลำดับที่ควรอ่าน... ]}
ชนิดของ section (เลือกใช้ตามที่เหมาะ):
- {"type": "bars", "title": "...", "items": [{"label": "PF2 RC21", "value": 12, "unit": "ครั้ง"}]}  ใช้กับการจัดอันดับ/เปรียบเทียบ (ไม่เกิน 8 แถว เรียงมากไปน้อย)
- {"type": "table", "title": "...", "columns": ["วันที่ / เวลา", "กะ", "พื้นที่", "หม้อ", "ปัญหา", "สาเหตุ"], "rows": [["2026-11-07 02:13", "NS", "PF2", "RC21", "...", "..."]]}  ไม่เกิน 15 แถว
- {"type": "actions", "title": "...", "items": [{"title": "สิ่งที่ต้องทำ", "detail": "รายละเอียด", "owner": "ผู้รับผิดชอบ", "priority": "high|medium|low"}]}  ใช้กับแผนแก้ไข/ข้อเสนอแนะ
- {"type": "5w1h", "title": "ตารางแผนงาน 5W1H", "items": [{"priority": "high|medium|low", "what": "ทำอะไร", "why": "ทำไม (อ้างอิงข้อมูล/ตัวเลขจริง)", "where": "ที่ไหน (พื้นที่/หม้อ)", "start": "YYYY-MM-DD", "end": "YYYY-MM-DD", "who": "ใคร", "how": "ทำอย่างไร"}]}  ใช้เมื่อถามแผนงาน / 5W1H / ใคร-ทำอะไร-เมื่อไร (3-8 แถว เรียงสำคัญมากไปน้อย · start/end เป็นวันที่หลังวันนี้)
- {"type": "text", "title": "...", "body": "ข้อความอธิบาย ใช้ - ขึ้นต้นบรรทัดเป็นรายการได้"}
- {"type": "list", "title": "...", "items": ["ข้อ 1", "ข้อ 2"]}
กติกา: kpis 0-4 อัน · ใช้ตัวเลขจากข้อมูลที่ให้มาเท่านั้น ห้ามแต่งตัวเลข · ถ้าข้อมูลไม่พอให้บอกใน summary
คำถามสั้น/ทั่วไป ตอบแค่ title + summary + section แบบ text ก็พอ · ทั้งหมดเป็นภาษาไทย"""


# ---- คุยด้วยเสียง (Gemini Live) · เฉพาะหัวหน้า · เบราว์เซอร์ ↔ เซิร์ฟเวอร์นี้ ↔ Google (API Key อยู่ที่เซิร์ฟเวอร์เท่านั้น)
GEMINI_LIVE_MODEL = os.environ.get("GEMINI_LIVE_MODEL", "").strip() or "gemini-3.8-live-extended-thinking"
# ระดับการคิดของรุ่น Extended Thinking (ต้องระบุ): low = ตอบไวเหมาะกับคุยเสียง · medium · high
GEMINI_LIVE_THINKING = (os.environ.get("GEMINI_LIVE_THINKING", "").strip().lower() or "low")
LIVE_URL = os.environ.get("GEMINI_LIVE_URL", "").strip() or "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent"
LIVE_SYSTEM = ("คุณคือผู้ช่วยหัวหน้างาน Retort ที่คุยกันด้วยเสียงภาษาไทย ตอบสั้น กระชับ เป็นภาษาพูด "
               "ไม่ต้องอ่านตารางหรือสัญลักษณ์ ใช้ตัวเลขจากข้อมูลที่ให้มาเท่านั้น ถ้าไม่มีข้อมูลให้บอกตรง ๆ "
               "ถ้าคำตอบยาว ให้สรุปประเด็นสำคัญ 2-3 ข้อก่อน แล้วถามว่าต้องการรายละเอียดเพิ่มไหม")


@app.websocket("/api/retort/live")
async def ws_retort_live(ws: WebSocket):
    if not (EDIT_PIN and ws.cookies.get("rt_access") == RT_SUP_TOKEN):  # เฉพาะรหัสหัวหน้า
        await ws.close(code=4403)
        return
    await ws.accept()
    key = gemini_key()
    if not key:
        await ws.send_text(json.dumps({"error": "ยังไม่ได้ตั้งค่า API Key ของ AI (ตั้งได้ที่หน้า ตั้งค่า)"}))
        await ws.close()
        return
    try:
        import websockets
    except ImportError:
        await ws.send_text(json.dumps({"error": "เซิร์ฟเวอร์ยังไม่มีโมดูล websockets · รัน pip install -r requirements.txt แล้วรีสตาร์ท"}))
        await ws.close()
        return
    try:
        first = json.loads(await ws.receive_text())  # {context, voice}
    except (WebSocketDisconnect, ValueError):
        return
    ctx = str(first.get("context") or "")[:60000]
    setup = {"setup": {
        "model": "models/" + GEMINI_LIVE_MODEL,
        "generationConfig": {"responseModalities": ["AUDIO"],
                             **({"thinkingConfig": {"thinkingLevel": GEMINI_LIVE_THINKING}} if GEMINI_LIVE_THINKING in ("low", "medium", "high") else {})},
        "systemInstruction": {"parts": [{"text": LIVE_SYSTEM + "\n\n" + RETORT_AI_SYSTEM + "\n\nข้อมูลปัญหา Retort ล่าสุด:\n" + ctx}]},
        "inputAudioTranscription": {}, "outputAudioTranscription": {}}}
    try:
        async with websockets.connect(LIVE_URL + "?key=" + key, max_size=None, open_timeout=20) as g:
            await g.send(json.dumps(setup))

            async def up():  # เบราว์เซอร์ → Google (รับเฉพาะเสียง/ข้อความ ไม่ให้เปลี่ยน setup)
                while True:
                    m = json.loads(await ws.receive_text())
                    if isinstance(m, dict) and ("realtimeInput" in m or "clientContent" in m):
                        await g.send(json.dumps({k: m[k] for k in ("realtimeInput", "clientContent") if k in m}))

            async def down():  # Google → เบราว์เซอร์
                async for raw in g:
                    await ws.send_text(raw.decode("utf-8") if isinstance(raw, (bytes, bytearray)) else raw)

            tasks = [asyncio.create_task(up()), asyncio.create_task(down())]
            done, pend = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            for t in pend:
                t.cancel()
            for t in done:
                ex = t.exception()
                if ex and not isinstance(ex, (WebSocketDisconnect, asyncio.CancelledError)):
                    raise ex
            reason = getattr(g, "close_reason", "") or ""
            if g.close_code and g.close_code != 1000:
                await ws.send_text(json.dumps({"error": f"AI ปิดการเชื่อมต่อ ({g.close_code}) {reason}".strip()}))
    except WebSocketDisconnect:
        return
    except Exception as e:  # noqa
        msg = str(e)
        if "thinking level" in msg.lower():
            msg = f"รุ่น {GEMINI_LIVE_MODEL} ต้องตั้งระดับการคิด · ตั้ง GEMINI_LIVE_THINKING=low/medium/high: {msg}"
        elif "1008" in msg or "not found" in msg.lower() or "not supported" in msg.lower():
            msg = f"ใช้รุ่น {GEMINI_LIVE_MODEL} ไม่ได้ (Key นี้อาจยังไม่เปิดใช้รุ่นนี้): {msg}"
        try:
            await ws.send_text(json.dumps({"error": msg[:300]}))
        except Exception:  # noqa
            pass
    try:
        await ws.close()
    except Exception:  # noqa
        pass


@app.post("/api/retort/ai/key")
async def api_retort_ai_key(request: Request):
    data = await request.json()
    _rt_sup(request, data.get("pin"))
    key = str(data.get("key") or "").strip()
    if key:
        if len(key) < 20 or any(c.isspace() for c in key):
            raise HTTPException(400, "รูปแบบ API Key ไม่ถูกต้อง")
        GEMINI_KEY_PATH.write_text(key, encoding="utf-8")
    elif GEMINI_KEY_PATH.exists():
        GEMINI_KEY_PATH.unlink()
    return {"ok": True, "configured": bool(gemini_key())}


@app.post("/api/retort/ai")
async def api_retort_ai(request: Request):
    """ถาม AI: ส่งข้อมูลปัญหา Retort ที่สรุปจากหน้าเว็บ (context) + ประวัติแชท (messages) ไปให้ Gemini — เฉพาะหัวหน้า"""
    _rt_sup(request)
    key = gemini_key()
    if not key:
        raise HTTPException(400, "ยังไม่ได้ตั้งค่า API Key ของ AI (ตั้งได้ที่หน้า ตั้งค่า)")
    data = await request.json()
    ctx = str(data.get("context") or "")[:150000]
    msgs = [m for m in (data.get("messages") or []) if isinstance(m, dict) and str(m.get("text") or "").strip()][-12:]
    if not msgs:
        raise HTTPException(400, "กรุณาพิมพ์คำถาม")
    contents = [{"role": "user", "parts": [{"text": "ข้อมูลสำหรับวิเคราะห์ (สรุปจากระบบ Retort Analysis):\n\n" + ctx}]},
                {"role": "model", "parts": [{"text": "รับทราบข้อมูลแล้ว พร้อมวิเคราะห์ครับ"}]}]
    for m in msgs:
        contents.append({"role": "model" if m.get("role") == "ai" else "user", "parts": [{"text": str(m["text"])[:4000]}]})
    body = {"systemInstruction": {"parts": [{"text": RETORT_AI_SYSTEM + "\n\n" + AI_JSON_SPEC}]}, "contents": contents,
            "generationConfig": {"temperature": 0.4, "maxOutputTokens": 16384, "responseMimeType": "application/json"}}
    r = await run_in_threadpool(_gemini_call, key, body)
    cands = r["data"].get("candidates") or []
    text = "".join(p.get("text", "") for c in cands[:1] for p in (c.get("content") or {}).get("parts", []) if not p.get("thought"))
    if not text.strip():
        reason = (cands[0].get("finishReason") if cands else "") or (r["data"].get("promptFeedback") or {}).get("blockReason", "")
        raise HTTPException(502, f"AI ไม่ได้ตอบกลับ ({reason or 'ไม่ทราบสาเหตุ'})")
    trunc = bool(cands) and cands[0].get("finishReason") == "MAX_TOKENS"
    return {"text": text.strip(), "model": "AI", "truncated": trunc}  # ไม่ส่งชื่อรุ่นไปที่หน้าเว็บ


