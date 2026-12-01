/* ui-prefs.js — ตั้งค่าการแสดงผลของเครื่องนี้ (ปุ่ม ⚙ บนหัวเว็บ): ฟอนต์ และ ขนาดตัวอักษร
 * - ฟอนต์ในเครื่อง server (IBM Plex Sans Thai, Sarabun) ใช้ได้แม้ไม่มีอินเทอร์เน็ต
 * - ฟอนต์ฟรีจาก Google Fonts (รองรับภาษาไทย) โหลดจาก fonts.googleapis.com เมื่อเลือก
 *   ถ้าเครื่องต่ออินเทอร์เน็ตไม่ได้ ระบบใช้ IBM Plex Sans Thai แทนโดยอัตโนมัติ
 * - ใส่ชื่อฟอนต์อื่นจาก Google Fonts เองได้ (ช่อง "ฟอนต์อื่น")
 * เก็บใน localStorage ของเครื่อง (pa_ff = ชื่อฟอนต์สำหรับ CSS, pa_gf = family ของ Google Fonts, pa_fs = ขนาด, pa_font = id)
 * หน้าเว็บอ่านค่าทันทีตอนเปิด (สคริปต์สั้นใน <head>) ไฟล์นี้เป็นแค่หน้าต่างตั้งค่า
 * ใช้ร่วมกันทุกหน้า: index.html · retort.html · users.html — ปุ่มที่มี data-uiprefs จะเปิดหน้าต่างนี้ */
(function () {
  "use strict";
  var FONTS = [
    { id: "plex", name: "IBM Plex Sans Thai", css: "'IBM Plex Sans Thai'", local: 1, note: "ค่าเริ่มต้น · อ่านง่าย คมชัด" },
    { id: "sarabun", name: "Sarabun", css: "Sarabun", local: 1, note: "สารบรรณ · คุ้นตา" },
    { id: "prompt", name: "Prompt", g: "Prompt:wght@300;400;500;600;700", note: "โมเดิร์น (แบบ DocHUB)" },
    { id: "kanit", name: "Kanit", g: "Kanit:wght@300;400;500;600;700", note: "หัวตัด ทันสมัย" },
    { id: "noto", name: "Noto Sans Thai", g: "Noto+Sans+Thai:wght@400;500;600;700", note: "เรียบ สะอาดตา" },
    { id: "notol", name: "Noto Sans Thai Looped", g: "Noto+Sans+Thai+Looped:wght@400;500;600;700", note: "มีหัว อ่านง่ายมาก" },
    { id: "anuphan", name: "Anuphan", g: "Anuphan:wght@400;500;600;700", note: "เรียบหรู" },
    { id: "baij", name: "Bai Jamjuree", g: "Bai+Jamjuree:wght@400;500;600;700", note: "กว้าง โปร่ง" },
    { id: "chakra", name: "Chakra Petch", g: "Chakra+Petch:wght@400;500;600;700", note: "เหลี่ยม เทคนิค" },
    { id: "mitr", name: "Mitr", g: "Mitr:wght@300;400;500;600", note: "กลมมน" },
    { id: "niramit", name: "Niramit", g: "Niramit:wght@400;500;600;700", note: "สุภาพ" },
    { id: "k2d", name: "K2D", g: "K2D:wght@400;500;600;700", note: "ตัวกลม อ่านง่าย" },
    { id: "krub", name: "Krub", g: "Krub:wght@400;500;600;700", note: "เป็นมิตร" },
    { id: "athiti", name: "Athiti", g: "Athiti:wght@400;500;600;700", note: "ผอม ประหยัดที่" },
    { id: "pridi", name: "Pridi", g: "Pridi:wght@300;400;500;600", note: "มีเชิง แบบหนังสือ" },
    { id: "system", name: "ฟอนต์ของเครื่อง", css: "'Leelawadee UI',Thonburi,Tahoma,system-ui", local: 1, note: "ไม่ต้องโหลด" }
  ];
  var SIZES = [[0.9, "เล็ก"], [1, "ปกติ"], [1.1, "ใหญ่"], [1.2, "ใหญ่มาก"], [1.35, "ใหญ่พิเศษ"]];
  var SAMPLE = "ตรวจพื้นที่หน้างาน PF1 · พบปัญหา 3 รายการ";
  var GF = "https://fonts.googleapis.com/css2?family=";
  var root = document.documentElement;

  function get(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function set(k, v) { try { if (v == null || v === "") localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function famName(g) { return decodeURIComponent(String(g).split(":")[0]).replace(/\+/g, " "); }

  function loadGF(g) {
    var l = document.getElementById("pa-gf");
    if (!g) { if (l) l.remove(); return; }
    var href = GF + g + "&display=swap";
    if (l && l.getAttribute("href") === href) return;
    if (!l) { l = document.createElement("link"); l.rel = "stylesheet"; l.id = "pa-gf"; document.head.appendChild(l); }
    l.href = href;
  }
  /* ใช้ฟอนต์: ff = ชื่อฟอนต์ใน CSS, g = family ของ Google Fonts (ว่าง = ฟอนต์ในเครื่อง) */
  function applyFont(id, ff, g) {
    set("pa_font", id); set("pa_ff", ff); set("pa_gf", g || "");
    if (ff) root.style.setProperty("--ff", ff); else root.style.removeProperty("--ff");
    loadGF(g || "");
  }
  function applySize(s) {
    s = Math.max(0.85, Math.min(1.5, +s || 1));
    set("pa_fs", s === 1 ? "" : String(s));
    if (s === 1) root.style.removeProperty("--fs"); else root.style.setProperty("--fs", String(s));
    window.dispatchEvent(new Event("resize"));  // ให้ตาราง/แถบที่คำนวณความสูงจัดใหม่
  }
  function curSize() { return +get("pa_fs", "1") || 1; }
  /* เข้าสู่ระบบอยู่ = จำไว้กับบัญชีด้วย (เปิดเครื่องอื่นได้ค่าเดียวกัน) · ค่าที่ตั้งล่าสุดชนะ */
  var syncT = 0;
  function save() {
    set("pa_at", String(Date.now()));
    clearTimeout(syncT);
    syncT = setTimeout(function () {
      try {
        fetch("/api/me/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
          body: JSON.stringify({ app: "ui", prefs: { font: curFont(), ff: get("pa_ff", ""), gf: get("pa_gf", ""), fs: curSize(), at: +get("pa_at", "0") } }) }).catch(function () {});
      } catch (e) {}
    }, 700);
  }
  function pull() {
    try {
      fetch("/api/me/prefs?app=ui", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        var p = j && j.prefs; if (!p || !p.at || +p.at <= +get("pa_at", "0")) return;
        applyFont(p.font || "plex", p.ff || "", p.gf || ""); applySize(+p.fs || 1); set("pa_at", String(p.at));
        if (box && !box.hidden) draw();
      }).catch(function () {});
    } catch (e) {}
  }
  function curFont() { return get("pa_font", "plex"); }

  /* ตัวอย่างฟอนต์ในรายการ: โหลดเฉพาะตัวอักษรที่ใช้แสดง (เล็กมาก) */
  var previewed = false;
  function loadPreviews() {
    if (previewed) return; previewed = true;
    var txt = encodeURIComponent("กขคงจฉชซญดตถทนบปผพฟมยรลวศสหอฮะาิีึืุูเแโใไำ่้๊๋็์ัABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 ·" + SAMPLE);
    FONTS.forEach(function (f) {
      if (!f.g) return;
      var l = document.createElement("link"); l.rel = "stylesheet";
      l.href = GF + f.g.split(":")[0] + ":wght@500&text=" + txt + "&display=swap";
      document.head.appendChild(l);
    });
  }

  var CSS = ".uip-bg{position:fixed;inset:0;z-index:200;background:rgba(10,20,50,.42);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px}"
    + ".uip-bg[hidden]{display:none}"
    + ".uip{width:min(760px,100%);max-height:min(92vh,860px);display:flex;flex-direction:column;background:rgba(255,255,255,.82);backdrop-filter:blur(26px) saturate(1.7);-webkit-backdrop-filter:blur(26px) saturate(1.7);border:1px solid rgba(255,255,255,.8);border-radius:24px;box-shadow:0 40px 80px -30px rgba(10,30,110,.55),0 0 0 1px rgba(21,82,240,.08);overflow:hidden;color:#0f1b3d;font-family:var(--ff,'IBM Plex Sans Thai'),'IBM Plex Sans Thai',Sarabun,Tahoma,sans-serif}"
    + ".uip-h{display:flex;align-items:center;gap:12px;padding:18px 20px 14px;border-bottom:1px solid #e8eef8}"
    + ".uip-ic{width:40px;height:40px;border-radius:14px;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#1e6bff,#1e9bff);box-shadow:0 10px 20px -10px rgba(21,82,240,.8);flex:none;position:relative}"
    + ".uip-ic::after{content:'';position:absolute;right:-3px;top:-3px;width:11px;height:11px;border-radius:99px;background:linear-gradient(135deg,#ffb040,#ff7a00);border:2px solid #fff}"
    + ".uip-ic svg{width:21px;height:21px}"
    + ".uip-h b{display:block;font-size:18px;font-weight:700}.uip-h small{display:block;color:#6b7489;font-size:13px}"
    + ".uip-x{margin-left:auto;width:38px;height:38px;border-radius:12px;border:1px solid #e3e8f2;background:#fff;color:#334155;font-size:18px;cursor:pointer}"
    + ".uip-x:hover{background:#f3f7ff}"
    + ".uip-b{overflow:auto;padding:16px 20px 6px}"
    + ".uip-pv{border-radius:18px;padding:16px 18px;background:linear-gradient(120deg,#1e5bff,#1e6bff 60%,#1e9bff);color:#fff;position:relative;overflow:hidden;margin-bottom:16px}"
    + ".uip-pv::after{content:'';position:absolute;right:-40px;bottom:-60px;width:220px;height:180px;background:radial-gradient(closest-side,rgba(255,138,0,.75),transparent);pointer-events:none}"
    + ".uip-pv small{display:block;opacity:.8;font-size:12px;letter-spacing:.06em}.uip-pv b{display:block;font-size:22px;font-weight:700;margin:2px 0}.uip-pv span{opacity:.9;font-size:15px}"
    + ".uip-sec{display:flex;align-items:baseline;gap:8px;margin:4px 0 10px}.uip-sec b{font-size:15px}.uip-sec small{color:#6b7489;font-size:12.5px}"
    + ".uip-sz{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:18px}"
    + ".uip-sz button{border:1px solid #e3e8f2;background:#fff;border-radius:12px;padding:8px 14px;cursor:pointer;font:inherit;font-weight:600;color:#334155;min-width:72px}"
    + ".uip-sz button.on{border-color:transparent;color:#fff;background:linear-gradient(120deg,#1e6bff,#1e9bff);box-shadow:0 10px 20px -12px rgba(21,82,240,.9)}"
    + ".uip-sz input{flex:1;min-width:160px;accent-color:#1e6bff}"
    + ".uip-sz em{font-style:normal;font-weight:700;color:#1e6bff;min-width:48px;text-align:right}"
    + ".uip-fl{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}"
    + ".uip-f{position:relative;text-align:left;border:1px solid rgba(255,255,255,.9);background:rgba(255,255,255,.72);border-radius:16px;padding:12px 14px;cursor:pointer;font:inherit;color:#0f1b3d;transition:border-color .15s,box-shadow .15s,transform .15s}"
    + ".uip-f:hover{border-color:#b9cdf8;transform:translateY(-1px);box-shadow:0 14px 28px -22px rgba(21,82,240,.7)}"
    + ".uip-f b{display:block;font-size:19px;font-weight:500;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".uip-f span{display:block;font-size:12px;color:#6b7489;margin-top:2px;font-family:'IBM Plex Sans Thai',Sarabun,Tahoma,sans-serif}"
    + ".uip-f i{position:absolute;right:10px;top:10px;font-style:normal;font-size:10.5px;font-weight:700;border-radius:99px;padding:1px 7px;background:#f1f5fb;color:#475569;font-family:'IBM Plex Sans Thai',Sarabun,Tahoma,sans-serif}"
    + ".uip-f.on{border-color:#1e6bff;box-shadow:0 0 0 3px rgba(21,82,240,.15)}.uip-f.on i{background:linear-gradient(135deg,#ffb040,#ff7a00);color:#fff}"
    + ".uip-cu{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 4px}.uip-cu input{flex:1;min-width:180px;border:1px solid #e3e8f2;border-radius:12px;padding:9px 12px;font:inherit;font-size:16px}"
    + ".uip-cu input:focus{outline:none;border-color:#1e6bff;box-shadow:0 0 0 3px rgba(21,82,240,.15)}"
    + ".uip-cu button{border:0;border-radius:12px;padding:9px 16px;font:inherit;font-weight:700;color:#fff;background:linear-gradient(120deg,#1e6bff,#1e9bff);cursor:pointer}"
    + ".uip-note{color:#6b7489;font-size:12.5px;margin:4px 0 0}.uip-note a{color:#1e6bff}"
    + ".uip-ft{display:flex;gap:8px;justify-content:space-between;align-items:center;padding:12px 20px 16px;border-top:1px solid #e8eef8}"
    + ".uip-ft button{border-radius:12px;padding:10px 18px;font:inherit;font-weight:700;cursor:pointer}"
    + ".uip-rs{border:1px solid #e3e8f2;background:#fff;color:#334155}"
    + ".uip-ok{border:0;color:#fff;background:linear-gradient(120deg,#ff9a1f,#ff6a00);box-shadow:0 10px 20px -10px rgba(255,122,0,.8);min-width:120px}"
    + "@media(max-width:560px){.uip-bg{align-items:flex-end;padding:0}.uip{border-radius:24px 24px 0 0;max-height:94vh}.uip-fl{grid-template-columns:1fr 1fr}.uip-f b{font-size:16px}}";

  var box = null;
  function build() {
    if (box) return box;
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    box = document.createElement("div"); box.className = "uip-bg"; box.hidden = true;
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "ตั้งค่าการแสดงผล");
    document.body.appendChild(box);
    box.addEventListener("click", onClick);
    box.addEventListener("input", function (e) { if (e.target.id === "uipRange") { applySize(+e.target.value / 100); save(); draw(true); } });
    box.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.id === "uipCustom") { e.preventDefault(); useCustom(); } });
    return box;
  }
  function draw(keepRange) {
    var s = curSize(), cur = curFont(), cg = get("pa_gf", ""), custom = cur === "custom" ? famName(cg) : "";
    var html = '<div class="uip"><div class="uip-h"><span class="uip-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V5h16v2M9 19h6M12 5v14"/></svg></span>'
      + '<div><b>ตั้งค่าการแสดงผล</b><small>ฟอนต์และขนาดตัวอักษร · จำไว้ในเครื่องนี้</small></div><button type="button" class="uip-x" data-uip="x" aria-label="ปิด">✕</button></div>'
      + '<div class="uip-b"><div class="uip-pv"><small>ตัวอย่าง</small><b>' + esc(SAMPLE) + '</b><span>วันที่ 1 ธ.ค. 2569 · 0123456789 · ABC abc</span></div>'
      + '<div class="uip-sec"><b>ขนาดตัวอักษร</b><small>ทั้งเว็บขยาย/ย่อตาม</small></div><div class="uip-sz">'
      + SIZES.map(function (z) { return '<button type="button" data-uips="' + z[0] + '" class="' + (Math.abs(s - z[0]) < 0.001 ? "on" : "") + '">' + z[1] + '</button>'; }).join("")
      + '<input type="range" id="uipRange" min="85" max="150" step="5" value="' + Math.round(s * 100) + '" aria-label="ขนาดตัวอักษร"><em>' + Math.round(s * 100) + '%</em></div>'
      + '<div class="uip-sec"><b>ฟอนต์</b><small>ในเครื่อง = ใช้ได้แม้ไม่มีเน็ต · Google Fonts = ฟอนต์ฟรี โหลดจากอินเทอร์เน็ต</small></div><div class="uip-fl">'
      + FONTS.map(function (f) {
          var fam = f.g ? "'" + famName(f.g) + "'" : f.css;
          return '<button type="button" class="uip-f ' + (cur === f.id ? "on" : "") + '" data-uipf="' + f.id + '"><b style="font-family:' + esc(fam) + ',\'IBM Plex Sans Thai\',sans-serif">' + esc(f.name === "ฟอนต์ของเครื่อง" ? "ฟอนต์ของเครื่อง" : f.name) + '</b><span>' + esc(f.note || "") + '</span><i>' + (cur === f.id ? "✓ ใช้อยู่" : f.local ? "ในเครื่อง" : "Google") + '</i></button>';
        }).join("")
      + '</div><div class="uip-cu"><input type="text" id="uipCustom" placeholder="ฟอนต์อื่นจาก Google Fonts เช่น Chonburi, Sriracha" value="' + esc(custom) + '" autocomplete="off"><button type="button" data-uip="custom">ใช้ฟอนต์นี้</button></div>'
      + '<p class="uip-note">ดูฟอนต์ฟรีที่รองรับภาษาไทยทั้งหมดได้ที่ <a href="https://fonts.google.com/?subset=thai" target="_blank" rel="noopener">fonts.google.com</a> แล้วพิมพ์ชื่อฟอนต์ในช่องด้านบน</p></div>'
      + '<div class="uip-ft"><button type="button" class="uip-rs" data-uip="reset">คืนค่าเริ่มต้น</button><button type="button" class="uip-ok" data-uip="x">เสร็จ</button></div></div>';
    var r = keepRange && box.querySelector("#uipRange"), focused = r && document.activeElement === r;
    if (keepRange && r) {  // ลากแถบขนาด: อัปเดตเฉพาะตัวเลข/ปุ่ม ไม่วาดใหม่ทั้งหมด (ไม่ให้แถบหลุดมือ)
      box.querySelector(".uip-sz em").textContent = Math.round(s * 100) + "%";
      box.querySelectorAll("[data-uips]").forEach(function (b) { b.classList.toggle("on", Math.abs(s - +b.dataset.uips) < 0.001); });
      if (focused) return;
    }
    box.innerHTML = html;
  }
  function useCustom() {
    var v = (box.querySelector("#uipCustom").value || "").trim().replace(/\s+/g, " ");
    if (!v) return;
    if (!/^[A-Za-z0-9 ]{2,60}$/.test(v)) { alert("ชื่อฟอนต์ใช้ตัวอักษรภาษาอังกฤษ/ตัวเลขตามที่เขียนใน Google Fonts"); return; }
    var g = encodeURIComponent(v).replace(/%20/g, "+") + ":wght@400;500;600;700";
    applyFont("custom", "'" + v + "'", g); save(); draw();
  }
  function onClick(e) {
    var b = e.target.closest("button"); if (!b) return;
    var d = b.dataset;
    if (d.uip === "x") { close(); return; }
    if (d.uip === "reset") { applyFont("plex", "", ""); applySize(1); save(); draw(); return; }
    if (d.uip === "custom") { useCustom(); return; }
    if (d.uips) { applySize(+d.uips); save(); draw(); return; }
    if (d.uipf) {
      var f = FONTS.filter(function (x) { return x.id === d.uipf; })[0]; if (!f) return;
      if (f.id === "plex") applyFont("plex", "", "");
      else applyFont(f.id, f.g ? "'" + famName(f.g) + "'" : f.css, f.g || "");
      save(); draw();
    }
  }
  function open() { build(); loadPreviews(); draw(); box.hidden = false; document.documentElement.classList.add("uip-open"); }
  function close() { if (box) box.hidden = true; document.documentElement.classList.remove("uip-open"); }

  // ปุ่มใดๆ ที่มี data-uiprefs เปิดหน้าต่างตั้งค่า (ปิดได้จากปุ่ม ✕ / เสร็จ เท่านั้น)
  document.addEventListener("click", function (e) { if (e.target.closest("[data-uiprefs]")) { e.preventDefault(); open(); } });
  // กรณีหน้าเว็บไม่ได้ใส่สคริปต์สั้นใน <head>: ใช้ค่าที่จำไว้ตอนโหลดไฟล์นี้
  (function () { var ff = get("pa_ff", ""), g = get("pa_gf", ""), s = get("pa_fs", ""); if (ff) root.style.setProperty("--ff", ff); if (s) root.style.setProperty("--fs", s); if (g) loadGF(g); })();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(pull, 1500); }); else setTimeout(pull, 1500);
  window.UIPrefs = { open: open, close: close, fonts: FONTS };
})();
