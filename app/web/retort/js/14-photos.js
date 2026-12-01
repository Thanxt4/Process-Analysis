/* ---------- รูปถ่าย + เวลาประทับ ---------- */
function loadImg(file) {
  return new Promise((res, rej) => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(u), 1000); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("เปิดรูปไม่ได้")); }; im.src = u; });
}
/* เวลาถ่ายจริงของรูป: อ่าน EXIF DateTimeOriginal ของ JPEG (กล้องมือถือใส่ไว้ทุกรูป)
   ไม่มี EXIF → รูปจากคลังใช้เวลาไฟล์ (lastModified) · ถ่ายจากกล้องตอนนี้ใช้เวลาปัจจุบัน */
function exifDate(v) {
  if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return null;
  let o = 2;
  while (o + 10 < v.byteLength) {
    const mk = v.getUint16(o), len = v.getUint16(o + 2);
    if ((mk & 0xFF00) !== 0xFF00 || mk === 0xFFDA) break;
    if (mk === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {  // "Exif"
      const t = o + 10, le = v.getUint16(t) === 0x4949;
      const u16 = q => v.getUint16(t + q, le), u32 = q => v.getUint32(t + q, le);
      const ifd = off => { const out = {}, n = u16(off); for (let i = 0; i < n && i < 400; i++) { const e = off + 2 + i * 12; out[u16(e)] = e; } return out; };
      const str = e => { const n = u32(e + 4), q = n > 4 ? u32(e + 8) : e + 8; let r = ""; for (let i = 0; i < n - 1 && i < 40; i++) r += String.fromCharCode(v.getUint8(t + q + i)); return r; };
      const i0 = ifd(u32(4)); let dt = "";
      if (i0[0x8769]) { const ex = ifd(u32(i0[0x8769] + 8)); if (ex[0x9003]) dt = str(ex[0x9003]); else if (ex[0x9004]) dt = str(ex[0x9004]); }
      if (!dt && i0[0x0132]) dt = str(i0[0x0132]);
      const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(dt);
      return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null;
    }
    o += 2 + len;
  }
  return null;
}
async function photoTime(file, fromCamera) {
  const okT = d => d && !isNaN(d) && d.getFullYear() >= 2015 && d.getTime() <= Date.now() + 5 * 60e3;
  try { const t = exifDate(new DataView(await file.slice(0, 256 * 1024).arrayBuffer())); if (okT(t)) return { at: t, src: "exif" }; } catch {}
  if (!fromCamera && file.lastModified && okT(new Date(file.lastModified))) return { at: new Date(file.lastModified), src: "file" };
  return { at: new Date(), src: "now" };
}
async function stampPhoto(file, when) {
  const im = await loadImg(file);
  const max = 1600, k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
  const w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d");
  g.drawImage(im, 0, 0, w, h);
  const n = when || new Date(); const hm = `${pad(n.getHours())}:${pad(n.getMinutes())}`;  // เวลาถ่ายจริง
  const l2 = `${dmy(bizISO(n))}  ${hm} น.  กะ ${shiftOf(hm)}`;  // วันที่แบบ i-Tail (วันใหม่เริ่ม 07:00)
  const fs = Math.max(16, Math.round(Math.min(w, h) * 0.042));
  try { await document.fonts.load(`700 ${fs}px Sarabun`); } catch {}
  g.font = `700 ${fs}px Sarabun, sans-serif`; g.textBaseline = "top";
  const padd = Math.round(fs * 0.6), lh = Math.round(fs * 1.35);
  const STAMP_L1 = U.stamp; const tw = Math.max(g.measureText(STAMP_L1).width, g.measureText(l2).width);
  const bx = Math.round(fs * 0.5), by = h - bx - (lh * 2 + padd * 2);
  g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(bx, by, tw + padd * 2, lh * 2 + padd * 2 - Math.round(fs * 0.2));
  g.fillStyle = U.amber; g.fillRect(bx, by, Math.max(4, Math.round(fs * 0.18)), lh * 2 + padd * 2 - Math.round(fs * 0.2));
  g.fillStyle = "#fff"; g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 2;
  g.fillText(STAMP_L1, bx + padd, by + padd);
  g.fillText(l2, bx + padd, by + padd + lh);
  return await new Promise(r => cv.toBlob(r, "image/jpeg", 0.86));
}
async function addPhotos(files, fromCamera) {
  const d = S.draft; const st = $("#upState"); d.ptimes = d.ptimes || {};
  for (const f of files) {
    if (d.photos.length >= U.form.maxPhotos) { toast(`แนบรูปได้สูงสุด ${U.form.maxPhotos} รูป`); break; }
    try {
      if (st) st.innerHTML = `<span class="ai-dots"><i></i><i></i><i></i></span>กำลังประทับเวลาและอัปโหลดรูป…`;
      const pt = await photoTime(f, fromCamera);
      const blob = await stampPhoto(f, pt.at); const fd = new FormData(); fd.append("file", blob, "photo.jpg");
      const r = await fetch("/api/retort/photo", { method: "POST", body: fd });
      if (r.status === 401) { showLock(true); break; }
      if (!r.ok) { let m = r.statusText; try { m = (await r.json()).detail || m; } catch {} throw new Error(m); }
      const fn = (await r.json()).file; d.photos.push(fn); d.ptimes[fn] = pt.at.getTime();
      if (pt.src !== "now") toast(`ประทับเวลาถ่ายจริง ${dmy(iso(pt.at))} ${pad(pt.at.getHours())}:${pad(pt.at.getMinutes())} น.`);
    } catch (e) { toast("อัปโหลดรูปไม่สำเร็จ: " + e.message); }
  }
  if (S.view === "log" && (S.step === 4 || S.step === 5)) { const y = window.scrollY; viewLog(); window.scrollTo(0, y); }
}
