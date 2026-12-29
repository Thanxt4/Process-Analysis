# Process Control & GMP + Retort Analysis

<img width="1901" height="908" alt="หน้าจอหลักของระบบ" src="https://github.com/user-attachments/assets/ad747a49-29f7-41d5-9696-eb724c30494a" />

เว็บแอปสำหรับตรวจพื้นที่หน้างาน ติดตามปัญหา และวิเคราะห์ Retort ใช้ได้ทั้งมือถือและคอมพิวเตอร์ ติดตั้งเป็นแอปบนหน้าจอโฮมได้

**เทคโนโลยี:** Python 3.10+ · FastAPI · SQLite · HTML/CSS/JavaScript (ไม่ต้อง build)

- [ความสามารถ](#ความสามารถ)
- [ติดตั้งครั้งแรก](#ติดตั้งครั้งแรก-windows)
- [ตั้งค่า](#ตั้งค่า)
- [อัปเดตเวอร์ชัน](#อัปเดตเวอร์ชัน)
- [เปิดให้เข้าจากนอกโรงงาน](#เปิดให้เข้าจากนอกโรงงาน-tailscale-funnel)
- [ข้อมูลและการสำรอง](#ข้อมูลและการสำรอง)
- [แก้ปัญหา](#แก้ปัญหา)
- [สำหรับผู้พัฒนา](#สำหรับผู้พัฒนา)

## ความสามารถ

| หน้า | ที่อยู่ | ใช้ทำอะไร |
|---|---|---|
| หน้าหลัก | `/` | **QC** ส่งผลตรวจพร้อมรูป/วิดีโอ · **PD** ดูและปิดเคส · **Checklist** · **HACCP** แผนผังกระบวนการและจุด CCP · **Slide** สร้าง PowerPoint |
| Retort Analysis | `/retort.html` | บันทึกปัญหา Retort · Process Deviation · IR · Survey · Follow Up · ทะเบียน HP · ผู้ช่วย AI |
| OT รายวัน | `/ot.html` | พนักงาน QC ลงเวลา OT ของตัวเอง · ดูทั้งหมด · ส่งออก Excel |
| Admin | `/users.html` | จัดการผู้ใช้และตั้งค่าระบบ |

มีแชท การแจ้งเตือน การค้นหา และการติดตามเรื่องค้างด้วย

ผู้ใช้เข้าสู่ระบบด้วยรหัสพนักงาน แผนกในระบบ: QC, PD, TP, QM, QA, EN, RD (บางหน้าเห็นเฉพาะบางแผนก เช่น OT เฉพาะ QC)

## ติดตั้งครั้งแรก (Windows)

ต้องมี [Python 3.10+](https://www.python.org/downloads/), [Git](https://git-scm.com/) และ [Node.js LTS](https://nodejs.org) (ใช้กับ PM2)

1. โหลดโค้ด

   ```bash
   git clone https://github.com/Thanxt4/Process-Analysis.git process-control-form
   ```
   ```bash
   cd process-control-form
   ```

2. ติดตั้งไลบรารี

   ```bash
   py -m venv .venv
   ```
   ```bash
   .venv\Scripts\python -m pip install -r requirements.txt
   ```

3. ให้เซิร์ฟเวอร์ทำงานเบื้องหลังและเปิดเองพร้อม Windows

   ```bash
   .\pm2_setup.bat
   ```

4. เปิด <http://localhost:8000>

5. ดูรหัสเริ่มต้นใน `data\pins.txt` ตามหัวข้อ [ตั้งค่า](#ตั้งค่า)

อยากลองรันแบบมีหน้าต่างก่อน ใช้ `.\start_server.bat` แทนข้อ 3

<details>
<summary>รันด้วย Docker</summary>

ตั้งค่าในหัวข้อ `environment` ของ `docker-compose.yml` (ไม่อ่าน `settings_local.bat`) แล้วรัน

```bash
docker compose up -d --build
```

</details>

## ตั้งค่า

**รหัสต่าง ๆ** อยู่ใน `data\pins.txt` ที่เครื่องเซิร์ฟเวอร์ ระบบสุ่มให้ตอนเปิดครั้งแรก เปิดดูหรือแก้ด้วย Notepad ได้

**ค่าอื่น** ใส่ใน `settings_local.bat` ที่โฟลเดอร์หลัก (ถ้าใส่รหัสไว้ในไฟล์นี้ด้วย จะใช้ค่าจากไฟล์นี้ก่อน)

```bat
set "CUTOFF=07:00"
```

แก้ไฟล์ใดก็ตามแล้วรัน `.\pm2_restart.bat` เพื่อให้มีผล

> [!WARNING]
> ทั้งสองไฟล์ไม่ถูกเก็บใน git ห้ามใส่รหัสจริงหรือ API Key ในไฟล์อื่นที่ commit

**รหัส**

| ชื่อ | ใช้กับ |
|---|---|
| `ADMIN_PASS` | หน้า Admin |
| `EDIT_PIN` | แก้หัวข้อ Checklist และสิทธิ์หัวหน้าในหน้า Retort |
| `RETORT_PIN` | พนักงานเข้าหน้า Retort |
| `SLIDE_PIN` | สร้าง/ดาวน์โหลดสไลด์ |
| `HACCP_PIN` | แก้ไขแผนผัง HACCP |
| `SIG_ADMIN_PIN` | จัดการลายเซ็นของบัญชีอื่น |
| `OT_DEL_PIN` | ลบพนักงานออกจากรายชื่อ OT |
| `ADMIN_PIN` | ลบผลตรวจ (ว่าง = ไม่ถาม) |
| `ACCESS_CODE` | รหัสก่อนเข้าเว็บ (ว่าง = ไม่ถาม) |

**ค่าอื่นที่ใช้บ่อย**

| ชื่อ | ค่าเริ่มต้น | ความหมาย |
|---|---|---|
| `CUTOFF` | `07:00` | เวลาตัดรอบประจำวัน |
| `BACKDATE_DAYS` | `7` | ส่ง/แก้ย้อนหลังได้กี่วัน |
| `REMIND_HOURS` | `3,1` | เตือนก่อนตัดรอบกี่ชั่วโมง |
| `MAX_IMAGES` | `8` | จำนวนรูปสูงสุดต่อ 1 สไลด์ |
| `MAX_VIDEO_SEC` / `MAX_VIDEO_MB` | `15` / `80` | ความยาว/ขนาดวิดีโอสูงสุด |
| `DATA_DIR` | `data` | ที่เก็บข้อมูล |
| `ARCHIVE_DIR` | `data\archive_uploads` | ที่เก็บรูปเก่าที่ย้ายออก |
| `GEMINI_API_KEY` | ว่าง | เปิดใช้ผู้ช่วย AI |

## อัปเดตเวอร์ชัน

```bash
git pull
```

- **แก้เฉพาะหน้าเว็บ** (`app/web`, `app/static`): ไม่ต้องรีสตาร์ท
- **แก้เซิร์ฟเวอร์** (`app/server`, `app/main.py`, `app/slides.py`) หรือไม่แน่ใจ:

  ```bash
  .\pm2_restart.bat
  ```

- **`requirements.txt` เปลี่ยน:** รันก่อนรีสตาร์ท

  ```bash
  .venv\Scripts\python -m pip install -r requirements.txt
  ```

จากนั้นกด Ctrl+Shift+R บนคอม หรือปิดแล้วเปิดแอปใหม่บนมือถือ

## เปิดให้เข้าจากนอกโรงงาน (Tailscale Funnel)

ติดตั้งและล็อกอิน [Tailscale](https://tailscale.com/download) ที่เครื่องเซิร์ฟเวอร์ แล้วรันครั้งเดียว

```bash
tailscale funnel --bg 8000
```

ดูลิงก์และสถานะ

```bash
tailscale funnel status
```

- ลิงก์เปิดได้จากอินเทอร์เน็ตทุกที่ จึงห้ามเผยแพร่รหัสใน `data\pins.txt`
- ตั้งเครื่องเซิร์ฟเวอร์ไม่ให้ Sleep และปิด key expiry ของเครื่องนี้ในหน้า Admin ของ Tailscale
- อย่าเปลี่ยนชื่อเครื่องใน Tailscale เพราะลิงก์จะเปลี่ยน

## ข้อมูลและการสำรอง

ข้อมูลจริงอยู่ใน `data/` ทั้งหมด และไม่อยู่ใน git

| ที่เก็บ | ข้อมูล |
|---|---|
| `app.db` | ฐานข้อมูลหลัก (SQLite) |
| `areas.json` | หัวข้อ Checklist ที่ใช้จริง |
| `uploads/`, `retort_photos/` | รูปและวิดีโอ |
| `signatures/`, `retort_signs/` | ลายเซ็น |
| `ot/` | OT แยกไฟล์ตามงวด และรายชื่อพนักงาน |
| `slides/` | ไฟล์ PowerPoint |
| `pins.txt` | รหัสของระบบ (ห้ามส่งต่อ) |
| `logs/` | log ของเซิร์ฟเวอร์ |

**ระบบไม่ได้สำรองข้อมูลทั้งหมดให้เอง** ควรทำเป็นประจำ:

1. `pm2 stop process-control`
2. คัดลอกโฟลเดอร์ `data` และไฟล์ `settings_local.bat` ไปไว้อีกไดรฟ์หรืออีกเครื่อง
3. `pm2 start process-control`

ถ้าตั้ง `ARCHIVE_DIR` ไว้นอก `data` ให้สำรองโฟลเดอร์นั้นด้วย

## แก้ปัญหา

เริ่มจากเปิด <http://localhost:8000> **ที่เครื่องเซิร์ฟเวอร์**

| อาการ | วิธีแก้ |
|---|---|
| localhost ไม่ขึ้น | รัน `.\pm2_restart.bat` แล้วดู `pm2 status` ต้องเป็น online |
| localhost ขึ้น แต่มือถือเข้าไม่ได้ | รัน `tailscale funnel --bg 8000` แล้วรอ 1–2 นาที · ยังไม่ได้ให้รีสตาร์ทเครื่อง |
| อัปเดตแล้วหน้าจอยังเหมือนเดิม | Ctrl+Shift+R หรือปิดแล้วเปิดแอปใหม่ · ถ้าแก้ฝั่งเซิร์ฟเวอร์ต้องรีสตาร์ทด้วย |
| PowerShell ไม่รู้จักไฟล์ `.bat` | ใส่ `.\` นำหน้า เช่น `.\pm2_restart.bat` |
| อัปโหลด PDF ใน Retort ไม่ได้ | ติดตั้งไลบรารีใหม่จาก `requirements.txt` · PDF ต้องไม่ใช่ภาพสแกน |

ดู log ล่าสุด (คำขอที่ช้าเกิน 1 วินาทีมีคำว่า `[ช้า]`)

```bash
pm2 logs process-control --lines 60 --nostream
```

## สำหรับผู้พัฒนา

```
app/
  main.py        จุดเริ่มเซิร์ฟเวอร์ · โหลดไฟล์ใน server/ ตามลำดับชื่อ
  server/        โค้ดเซิร์ฟเวอร์ แยกตามหัวข้อ (mNN_ชื่อ.py)
    m90_web_pages.py     รวม CSS/JS ย่อย + ใส่เลขเวอร์ชัน
    m99_static_mount.py  ต้องอยู่ท้ายสุด
  web/           หน้าเว็บ แต่ละหน้ามี js/ และ css/ ของตัวเอง
    index/  retort/  ot/  users/
    chat/   keep/        ส่วนที่ใช้ร่วมกัน (แชท · เก็บข้อความที่พิมพ์ค้าง)
  static/        ไอคอน · ฟอนต์ · sw.js · manifest
  slides.py      สร้างไฟล์ PowerPoint
  areas.json     หัวข้อ Checklist เริ่มต้น (ใช้เมื่อไม่มี data/areas.json)
```

- **หน้าเว็บ:** เซิร์ฟเวอร์ต่อไฟล์ย่อยใน `js/` และ `css/` ตามเลขหน้าชื่อไฟล์ แก้แล้วเห็นผลโดยไม่ต้องรีสตาร์ท
- **เซิร์ฟเวอร์:** ทุกไฟล์ใน `server/` ใช้ตัวแปรร่วมกัน ชื่อฟังก์ชันจึงห้ามซ้ำกัน · แก้แล้วต้องรีสตาร์ท
- **เลขเวอร์ชัน:** `?v=` และ `sw.js` เปลี่ยนตามเนื้อหาเอง ไม่ต้องแก้มือ
- **สี:** ใช้ตัวแปรใน `app/web/index/css/00-tokens.css` เช่น `var(--blue-700)` แทนการเขียนรหัสสี
- **ก่อน commit:** ห้ามมีรหัสจริง API Key รายชื่อพนักงาน หรือข้อมูลจาก `data/`

รันระหว่างพัฒนา โดยใช้ข้อมูลทดสอบแยกจากของจริง (PowerShell เริ่มจากโฟลเดอร์หลัก)

```powershell
$env:DATA_DIR = "$PWD\data-dev"; cd app; ..\.venv\Scripts\python -m uvicorn main:app --port 8001 --reload
```
