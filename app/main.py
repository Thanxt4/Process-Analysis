"""
Process Control – ฟอร์มตรวจพื้นที่หน้างาน (จุดเริ่มของเซิร์ฟเวอร์: uvicorn main:app)

โค้ดเซิร์ฟเวอร์แยกเป็นไฟล์ตามหัวข้อไว้ที่ app/server/ (m01_imports.py, m02_settings.py, …)
ไฟล์นี้โหลดทุกไฟล์ตามลำดับชื่อ เข้ามาในเนมสเปซเดียวกัน → ทำงานเหมือนเป็นไฟล์เดียว
(ตัวแปร/ฟังก์ชันของไฟล์ก่อนหน้า ใช้ในไฟล์ถัดไปได้เลย · error จะบอกชื่อไฟล์ย่อยและบรรทัดที่ถูกต้อง)

เพิ่มส่วนใหม่: สร้างไฟล์ app/server/mNN_ชื่อ.py โดยเลข NN กำหนดลำดับ
ส่วนที่ต้องอยู่ท้ายสุด (mount ไฟล์ static) อยู่ใน m99_static_mount.py
"""
from pathlib import Path as _Path

for _part in sorted((_Path(__file__).resolve().parent / "server").glob("m[0-9][0-9]_*.py")):
    exec(compile(_part.read_text(encoding="utf-8"), str(_part), "exec"), globals())
del _part
