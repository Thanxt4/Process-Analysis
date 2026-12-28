/* iPhone/iPad: แตะช่องกรอกแล้วไม่ซูมเข้าอัตโนมัติ (ยังใช้สองนิ้วซูมเองได้ตามปกติ) · Android ไม่ซูมเองอยู่แล้ว จึงไม่แตะ */
(() => { const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const vp = document.querySelector('meta[name="viewport"]');
  if(ios && vp && !/maximum-scale/.test(vp.content)) vp.content += ", maximum-scale=1"; })();
