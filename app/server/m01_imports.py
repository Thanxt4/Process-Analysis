"""
Process Control – ฟอร์มตรวจพื้นที่หน้างาน
- กรอกข้อมูลรายพื้นที่ (ข้อความ + รูป)
- Checklist ว่าพื้นที่ไหนตรวจแล้ว / ยังไม่ตรวจ
- Generate สไลด์ (.pptx) จากข้อมูลและรูป
- ตัดรอบทุกวันเวลา 07:00 น. (รอบ = 07:00 วันนี้ ถึง 06:59 วันถัดไป) และสร้างสไลด์เก็บไว้อัตโนมัติ
"""
import base64
import hashlib
import re
import secrets
import io
import asyncio
import contextvars
import json
import mimetypes
import os
import sqlite3
import threading
import time as _time
import shutil
import uuid
from contextlib import contextmanager
from datetime import date, datetime, time, timedelta
from pathlib import Path
from typing import List, Optional
from zoneinfo import ZoneInfo

from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse, Response, StreamingResponse
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from PIL import Image, ImageOps

import slides as _slides_mod
from slides import SLIDES_VERSION, build_pptx, build_pptx_multi

# เวลาแก้ไขล่าสุดของโค้ดสร้างสไลด์: ไฟล์สไลด์ที่เก็บไว้ก่อนหน้านี้ถือว่าเก่า → สร้างใหม่อัตโนมัติเมื่อมีคนกดดาวน์โหลด
SLIDES_CODE_MTIME = Path(_slides_mod.__file__).stat().st_mtime

