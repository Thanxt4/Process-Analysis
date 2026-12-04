<img width="1901" height="908" alt="image" src="https://github.com/user-attachments/assets/ad747a49-29f7-41d5-9696-eb724c30494a" /># Process-Analysis-

ฟอร์มตรวจพื้นที่ Process Control & GMP + Retort Analysis (FastAPI + SQLite)

## โครงสร้างโค้ด

```
app/
  main.py              จุดเริ่มเซิร์ฟเวอร์ (uvicorn main:app) · โหลดไฟล์ใน server/ ตามลำดับชื่อ
  server/              โค้ดเซิร์ฟเวอร์ แยกตามหัวข้อ
    m01_imports.py … m29_*.py   (ตั้งค่า · ฐานข้อมูล · บัญชี · Checklist · Present · HACCP · Retort · …)
    m90_web_pages.py   ส่งหน้าเว็บ: รวมไฟล์ CSS/JS ย่อย + ใส่เลขเวอร์ชัน + sw.js อัตโนมัติ
    m99_static_mount.py         ต้องอยู่ท้ายสุด (ไฟล์ static)
  web/                 โค้ดหน้าเว็บ แยกตามหน้า
    index/             หน้าหลัก (Process Control & GMP)
      page.html        โครงหน้า (HTML)
      css/00-tokens.css   ชุดสีกลาง (design tokens) — เปลี่ยนสีทั้งเว็บที่นี่
      css/NN-*.css     สไตล์แยกตามส่วน
      js/NN-*.js       สคริปต์แยกตามส่วน (form, checklist, present, haccp, …)
    retort/            หน้า Retort Analysis (CSS ใส่ไว้ในหน้า เพราะระบบเปลี่ยนสีธีมแก้ <style> โดยตรง)
    users/             หน้าจัดการผู้ใช้
  static/              ไฟล์คงที่ (รูปไอคอน · ฟอนต์ · sw.js · manifest)
  slides.py            สร้างไฟล์ PowerPoint
data/                  ข้อมูลจริง (ฐานข้อมูล · รูป · Checklist) — ไม่อยู่ใน git
```

### หลักการ

- **แก้หน้าเว็บ:** แก้ไฟล์ใน `app/web/<หน้า>/css` หรือ `js` ได้เลย เซิร์ฟเวอร์เอาไฟล์ย่อยมาต่อกันตามลำดับเลขหน้าชื่อไฟล์
  เป็น CSS 1 ไฟล์ + JS 1 ไฟล์ต่อหน้า (ทำงานเหมือนเขียนไว้ในไฟล์เดียว) · ไม่ต้องรีสตาร์ทเซิร์ฟเวอร์
- **เลขเวอร์ชัน:** ลิงก์ CSS/JS มี `?v=` ตามเนื้อหา และ `sw.js` ได้เลขเวอร์ชันอัตโนมัติ → ไม่ต้องแก้เลขเองอีก
  มือถือโหลดใหม่เฉพาะตอนโค้ดเปลี่ยน
- **เพิ่มส่วนใหม่:** หน้าเว็บ = สร้าง `app/web/index/js/NN-ชื่อ.js` (เลข NN กำหนดลำดับ) ·
  เซิร์ฟเวอร์ = สร้าง `app/server/mNN_ชื่อ.py` (ต้องรีสตาร์ทเซิร์ฟเวอร์)
- **สี:** ใช้ตัวแปรจาก `00-tokens.css` เช่น `var(--blue-700)`, `var(--accent)` แทนการเขียนรหัสสี
<!-- update 2 -->
