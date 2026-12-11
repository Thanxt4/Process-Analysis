/* ---------- ช่องในการ์ด "รายละเอียด" (ตั้งค่าได้ · เก็บใน config.details) ----------
   builtin = เก็บในช่องเดิมของรายการ (code / duration / product / batch / detail) · ช่องที่เพิ่มเอง เก็บใน values (key ขึ้นต้น x_) */
const DEFAULT_DETAILS = [
  { key: "code", label: "Code", type: "text", ph: "เช่น D018", builtin: true },
  { key: "duration", label: "ระยะเวลาที่เกิดปัญหา", type: "number", builtin: true },  // กรอกเป็น ชั่วโมง + นาที · เก็บเป็นนาทีรวม
  { key: "product", label: "สินค้า", type: "select", options: ["Cup", "Can", "Pouch", "Freeze Dry"], builtin: true },
  { key: "batch", label: "Retort no./รอบหม้อ", type: "text", builtin: true },
  { key: "detail", label: "รายละเอียดเพิ่มเติม", type: "textarea", builtin: true }
];
const DF_TYPES = [["text", "ข้อความ"], ["number", "ตัวเลข"], ["select", "ตัวเลือก (dropdown)"], ["textarea", "ข้อความยาว"]];
const DF_LOCKED = { duration: "number", detail: "textarea" };  // ช่องที่ใช้ในการวิเคราะห์/แสดงผล เปลี่ยนชนิดไม่ได้
function detailFields() {
  const raw = Array.isArray(S.config.details) && S.config.details.length ? S.config.details : DEFAULT_DETAILS;
  const seen = new Set(), out = [];
  raw.forEach(x => { if (!x || typeof x.key !== "string" || seen.has(x.key)) return; const bi = DEFAULT_DETAILS.find(d => d.key === x.key);
    if (!bi && !/^x_[a-z0-9]{1,20}$/.test(x.key)) return; seen.add(x.key);
    const type = (bi && DF_LOCKED[x.key]) || (DF_TYPES.some(t => t[0] === x.type) ? x.type : "text");
    let label = String(x.label || (bi && bi.label) || "หัวข้อ").slice(0, 40);
    if (x.key === "batch" && /^(batch\s*)?รอบหม้อ$/i.test(label.trim())) label = "Retort no./รอบหม้อ";  // ชื่อเดิม → ชื่อใหม่
    let options = type === "select" ? (Array.isArray(x.options) ? x.options : []).map(o => String(o).trim().slice(0, 40)).filter(Boolean).slice(0, 30) : [];
    // ตัวเลือกชุดเดิม (ถ้วย/ถุง/กระป๋อง หรือ Can/Cup/Pouch/Spout/Sachet) → ชุดปัจจุบัน Cup, Can, Pouch, Freeze Dry
    if (x.key === "product" && (!options.length || options.every(o => PRODUCT_TH[o] || ["Can", "Cup", "Pouch", "Spout", "Sachet"].includes(o)))) options = bi.options;
    out.push({ key: x.key, builtin: !!bi, label, type, ph: String(x.ph || "").slice(0, 40), options, hide: !!x.hide }); });
  DEFAULT_DETAILS.forEach(d => { if (!seen.has(d.key)) out.push({ ...d, options: d.options || [], hide: true }); });  // ช่องเดิมที่หายไป = ซ่อนไว้
  return out;
}
/* นาทีรวม → "1 ชม. 30 นาที" (ค่าที่ไม่ใช่ตัวเลข แสดงตามเดิม) */
/* Come up เกิน: ใช้ "ระยะเวลาที่เกิดปัญหา" (นาที) แยกเป็น > 3 นาที / ไม่เกิน 3 นาที */
const CU_MIN = 3;
const isCuCat = id => { const c = typeof id === "object" ? id : catById(id); return !!c && (c.id === "c12" || /^Come up เกิน/.test(c.name || "")); };
const cuKind = x => { const n = num(x.duration); return n == null || n <= 0 ? "none" : n > CU_MIN ? "gt" : "le"; };
const CU_LBL = { gt: `มากกว่า ${CU_MIN} นาที`, le: `ไม่เกิน ${CU_MIN} นาที`, none: "ไม่ระบุเวลา" };
const fmtDur = v => { const n = num(v); if (n == null) return String(v || ""); const h = Math.floor(n / 60), m = Math.round((n - h * 60) * 100) / 100;
  return h ? `${h} ชม.${m ? ` ${m} นาที` : ""}` : `${m} นาที`; };
const detailVal = (x, df) => df.builtin ? (x[df.key] ?? "") : (x.values || {})[df.key] ?? "";
function detailInput(df, d) {
  const v = String(detailVal(d, df) || ""), attr = (df.builtin ? `data-k="${df.key}"` : `data-v="${df.key}"`) + (df.key === "batch" ? ` onfocus="const n=this.value.length;setTimeout(()=>this.setSelectionRange(n,n),0)"` : ""), lab = `<span class="lab">${esc(df.label)}</span>`;
  if (df.key === "duration") { const n = num(v), h = n == null ? "" : Math.floor(n / 60), m = n == null ? (v || "") : Math.round((n - Math.floor(n / 60) * 60) * 100) / 100;
    const cu = (d.cats || []).some(isCuCat), lab2 = cu ? `<span class="lab">${esc(df.label)} <span class="req">*</span> <small class="sub">(Come up เกิน: ใส่เวลาที่เกินเป็นนาที)</small></span>` : lab;
    return `<div class="f full">${lab2}<div class="hm2"><label><input data-dur="h" inputmode="numeric" value="${h || ""}" placeholder="0" aria-label="ชั่วโมง"><span>ชม.</span></label><label><input data-dur="m" inputmode="decimal" value="${m === 0 && !h ? "" : m === 0 ? "0" : esc(m)}" placeholder="0" aria-label="นาที"><span>นาที</span></label></div></div>`; }
  if (df.type === "textarea") return `<label class="f full">${lab}<textarea ${attr} rows="2" placeholder="${esc(df.ph)}">${esc(v)}</textarea></label>`;
  if (df.type === "select") { const opts = v && !df.options.includes(v) ? [...df.options, v] : df.options;  // ค่าเดิมที่ไม่อยู่ในตัวเลือก ยังเลือกค้างไว้
    return `<label class="f">${lab}<select ${attr}><option value="">— เลือก —</option>${opts.map(o => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`; }
  return `<label class="f">${lab}<input ${attr} ${df.type === "number" ? 'inputmode="decimal"' : ""} value="${esc(v)}" placeholder="${esc(df.ph)}"${df.key === "code" ? ' autocapitalize="characters"' : ""}></label>`;
}
/* ใส่รหัสแก้ไข (พนักงาน) ก่อนทำงานของหัวหน้า · หัวหน้าที่เข้าระบบแล้วผ่านได้เลย */
function needEditPin(title, then) {
  if (S.role === "sup" || S.pin) return then();
  modal(`<h2>${esc(title)}</h2><p class="sub" style="margin:4px 0 12px">ใส่รหัสผ่านหัวหน้า (Supervisor) เพื่อแก้ไข</p>
    <input type="password" id="epIn" inputmode="numeric" autocomplete="off" placeholder="รหัสผ่าน" style="text-align:center;font-size:20px;letter-spacing:4px">
    <p class="sub" id="epErr" style="color:var(--bad);min-height:20px;margin:6px 0 0"></p>
    <div class="row" style="margin-top:6px"><button class="blk" data-close>ยกเลิก</button><button class="blk pri" id="epOk">ตกลง</button></div>`, box => {
    const i = box.querySelector("#epIn"), ok = box.querySelector("#epOk"); setTimeout(() => i.focus(), 60); i.onkeydown = e => { if (e.key === "Enter") ok.click(); };
    ok.onclick = async () => { const pin = i.value.trim(); if (!pin) return;
      try { await jpost("/api/admin/check", { pin }); S.pin = pin; closeModal(); then(); }
      catch { box.querySelector("#epErr").textContent = "รหัสผ่านไม่ถูกต้อง"; i.select(); } };
  });
}
function openDetailEditor(after) {
  const L = detailFields().map(x => ({ ...x, options: [...x.options] }));
  const draw = box => {
    box.innerHTML = `<div class="tm-h"><div><small>การ์ดรายละเอียด</small><h2>แก้ไขหัวข้อ</h2></div><button class="tm-x" data-close aria-label="ปิด">${I("x")}</button></div>
      <p class="sub" style="margin:-4px 0 10px">เปลี่ยนชื่อ · ชนิดช่อง · ตัวเลือกของ dropdown · เรียงลำดับ · ซ่อน/ลบ · ข้อมูลที่บันทึกไว้แล้วไม่หาย</p>
      ${L.map((x, i) => `<div class="dfrow ${x.hide ? "off" : ""}">
        <div class="dfr1"><input data-dl="${i}" value="${esc(x.label)}" maxlength="40" placeholder="ชื่อหัวข้อ">
          <button class="ghost mv" data-dmv="${i}.-1" ${i ? "" : "disabled"} aria-label="เลื่อนขึ้น">${I("up")}</button><button class="ghost mv" data-dmv="${i}.1" ${i < L.length - 1 ? "" : "disabled"} aria-label="เลื่อนลง">${I("down")}</button>
          ${x.builtin ? `<button class="ghost sm" data-dh="${i}">${x.hide ? "แสดง" : "ซ่อน"}</button>` : `<button class="ghost sm danger" data-ddel="${i}" aria-label="ลบ">${I("trash")}</button>`}</div>
        <div class="dfr2"><select data-dt="${i}" ${DF_LOCKED[x.key] ? "disabled" : ""}>${DF_TYPES.map(([v, l]) => `<option value="${v}" ${x.type === v ? "selected" : ""}>${l}</option>`).join("")}</select>
          ${x.type === "select" ? `<input data-do="${i}" value="${esc(x.options.join(", "))}" placeholder="ตัวเลือก คั่นด้วย , เช่น ถ้วย, ถุง, กระป๋อง">` : `<input data-dp="${i}" value="${esc(x.ph)}" maxlength="40" placeholder="ข้อความตัวอย่างในช่อง (ไม่บังคับ)">`}</div>
      </div>`).join("")}
      <button class="dash blk" id="dfAdd" style="margin-top:10px">${I("plus")}เพิ่มหัวข้อ</button>
      <p class="sub" id="dfErr" style="color:var(--bad);min-height:18px;margin:8px 0 0"></p>
      <div class="row" style="margin-top:4px"><button class="blk" data-close>ยกเลิก</button><button class="blk pri" id="dfSave">${I("check")}บันทึกหัวข้อ</button></div>`;
    box.querySelectorAll("[data-close]").forEach(x => x.onclick = closeModal);
  };
  modal("", box => {
    box.parentElement.classList.add("center"); draw(box);
    box.oninput = e => { const t = e.target, ds = t.dataset;
      if (ds.dl != null) L[+ds.dl].label = t.value; else if (ds.dp != null) L[+ds.dp].ph = t.value;
      else if (ds.do != null) L[+ds.do].options = t.value.split(/[,\n]/).map(o => o.trim()).filter(Boolean); };
    box.onchange = e => { const t = e.target; if (t.dataset.dt != null) { const x = L[+t.dataset.dt]; x.type = t.value; if (x.type === "select" && !x.options.length) x.options = []; draw(box); } };
    box.onclick = async e => { const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
      if (ds.dmv) { const [i, k] = ds.dmv.split(".").map(Number); [L[i], L[i + k]] = [L[i + k], L[i]]; draw(box); }
      else if (ds.dh != null) { L[+ds.dh].hide = !L[+ds.dh].hide; draw(box); }
      else if (ds.ddel != null) { L.splice(+ds.ddel, 1); draw(box); }
      else if (b.id === "dfAdd") { L.push({ key: "x_" + Date.now().toString(36), label: "", type: "text", ph: "", options: [], hide: false }); draw(box); const ins = box.querySelectorAll("[data-dl]"); ins[ins.length - 1].focus(); }
      else if (b.id === "dfSave") {
        const err = box.querySelector("#dfErr");
        if (L.some(x => !x.label.trim())) { err.textContent = "ใส่ชื่อหัวข้อให้ครบทุกช่อง"; return; }
        if (L.some(x => x.type === "select" && !x.options.length && !x.hide)) { err.textContent = "ช่องแบบตัวเลือก ต้องมีตัวเลือกอย่างน้อย 1 ข้อ"; return; }
        S.config.details = L.map(x => ({ key: x.key, label: x.label.trim(), type: x.type, ph: x.ph, options: x.type === "select" ? x.options : [], hide: !!x.hide }));
        b.disabled = true; const ok = await saveConfig(); b.disabled = false;
        if (ok) { closeModal(); toast("บันทึกหัวข้อแล้ว"); after && after(); } else err.textContent = "บันทึกไม่สำเร็จ";
      } };
  }, "fsheet");
}
// รูปถ่ายปัญหา ในการ์ดรายละเอียด (ปัญหาทั่วไป / ออก IR) · เวลาในรูปต่างจากเวลาที่บันทึก → เสนอให้ใช้เวลาถ่ายจริง
function photoIn(d) {
  const pts = d.photos.map(f => (d.ptimes || {})[f]).filter(Boolean); let hint = "";
  if (pts.length) { const t0 = Math.min(...pts), at = new Date(t0), hm = `${pad(at.getHours())}:${pad(at.getMinutes())}`;
    if (Math.abs(at - realTs(d.date, d.time)) > 10 * 60e3) hint = `<div class="ptime">${I("clock")}<div>รูปถ่ายเมื่อ <b>${dmy(bizISO(at))} ${hm} น.</b> (กะ ${shiftOf(hm)}) · เวลาที่บันทึกไว้ ${dmy(d.date)} ${esc(d.time)} น.</div><button class="soft sm" id="usePt" data-t="${t0}">ใช้เวลาถ่ายรูป</button></div>`; }
  return `<div class="f full photoin"><span class="lab">รูปถ่ายปัญหา <small class="sub" style="font-weight:500">${d.photos.length ? `${d.photos.length} รูป · เพิ่มหรือลบได้` : "ไม่บังคับ · มีเวลาประทับอัตโนมัติ"}</small></span>${photoPicker(d)}${hint}</div>`;
}
