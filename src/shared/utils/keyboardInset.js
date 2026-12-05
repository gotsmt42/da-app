/**
 * keyboardInset — ยกหน้าต่าง/แผ่นเลื่อนขึ้นพ้นคีย์บอร์ดมือถือ
 *
 * 🐛 (5 ธ.ค. 2569 ผู้ใช้: "มันบังช่องกรอกซะเยอะ ทำให้ใช้งานยากขึ้น") — กล่อง "ยกเลิกใบนี้" ช่องเหตุผลกับปุ่มยืนยัน
 *    จมอยู่ใต้คีย์บอร์ด เพราะ Chrome มือถือ (ตั้งแต่ v108) และ Safari ไม่ย่อหน้าเว็บตอนคีย์บอร์ดขึ้น
 *    แค่เอาคีย์บอร์ดมาทับ → หน้าต่างที่ตรึงกลางจอ/ชิดล่างจอโดนบังครึ่งล่าง
 *
 * ✅ 2 ชั้น:
 *    1. index.html  viewport `interactive-widget=resizes-content` → Chrome/Android ย่อหน้าเว็บให้พ้นคีย์บอร์ดเอง
 *    2. ที่นี่ (สำรองสำหรับ iOS/เบราว์เซอร์ที่ไม่รองรับข้อ 1) วัดส่วนที่คีย์บอร์ดบังจาก visualViewport
 *       แล้วตั้งตัวแปร CSS --tt-kb + คลาส .tt-kb-open ที่ <html> — index.css ใช้ย่อพื้นที่ของหน้าต่างให้เหลือเฉพาะส่วนที่มองเห็น
 *       (ถ้าข้อ 1 ทำงานแล้ว innerHeight จะเล็กลงพร้อมกัน ค่าที่วัดได้ = 0 จึงไม่ยกซ้ำสองต่อ)
 */
const MIN_KB = 120; // ต่ำกว่านี้คือแถบที่อยู่ของเบราว์เซอร์ยืด/หด ไม่ใช่คีย์บอร์ด

let installed = false;

export function installKeyboardInset() {
  if (installed || typeof window === "undefined" || !window.visualViewport) return;
  installed = true;
  const vv = window.visualViewport;
  const root = document.documentElement;
  let last = -1;
  const update = () => {
    const hidden = Math.round(window.innerHeight - vv.height - vv.offsetTop);
    const kb = hidden >= MIN_KB ? hidden : 0;
    if (kb === last) return;
    last = kb;
    root.style.setProperty("--tt-kb", `${kb}px`);
    root.classList.toggle("tt-kb-open", kb > 0);
    // หน้าต่างหดลงแล้ว ช่องที่กำลังพิมพ์อาจตกไปอยู่ใต้ขอบ → เลื่อนมาให้เห็น (เฉพาะเมื่อมองไม่เห็นจริงๆ)
    if (kb > 0) requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = document.activeElement;
      if (!el?.matches?.("input, textarea, [contenteditable=true]")) return;
      const r = el.getBoundingClientRect();
      const visibleBottom = vv.offsetTop + vv.height;
      if (r.bottom > visibleBottom - 8 || r.top < vv.offsetTop) el.scrollIntoView({ block: "nearest" });
    }));
  };
  vv.addEventListener("resize", update, { passive: true });
  vv.addEventListener("scroll", update, { passive: true });
  update();
}
