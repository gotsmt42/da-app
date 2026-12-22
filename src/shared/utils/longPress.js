/**
 * longPress — มือถือ: กดแช่ที่การ์ด = เปิดเมนู ⋮ ของการ์ดนั้น (เหมือนแอปทั่วไป)
 * (22 ธ.ค. 2569 ผู้ใช้: "จอมือถือทำให้กดแช่ตามงานนั้นๆ เพื่อเปิด more ได้ด้วย")
 *
 * ใช้: <Box {...longPressProps((el) => el.querySelector(...)?.click())}>
 *   • แช่ 480ms โดยนิ้วไม่ขยับเกิน 10px = ทำงาน + สั่นสั้นๆ · ระหว่างแช่การ์ดยุบลงเล็กน้อยให้รู้ว่ากำลังจะเปิด
 *   • ขยับนิ้ว (เลื่อนจอ/ปัดเปลี่ยนหน้า) = ยกเลิก · ยกนิ้วหลังเปิดเมนูแล้ว ไม่นับเป็นการแตะการ์ด (ไม่เปิดรายละเอียดซ้อน)
 *   • ระหว่างที่เปิดเมนูไปแล้วแต่ยังไม่ยกนิ้ว ติด [data-long-pressed] ไว้ — ตัวปัดเปลี่ยนหน้า (swipePaging) จะไม่ทำงาน
 *   • ปิดเมนูคัดลอก/เลือกข้อความของระบบ (ไม่งั้นกดแช่แล้วขึ้นแถบเลือกข้อความทับเมนูของเรา)
 *   • จอคอม (เมาส์) ไม่มีผล — มีปุ่ม ⋮ และคลิกขวาของเบราว์เซอร์ตามปกติ
 */
const HOLD_MS = 480;
const SLOP = 10;
const coarse = () => typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;

// สถานะอยู่ระดับโมดูล (กดแช่ได้ทีละจุดอยู่แล้ว) — การ์ดวาดใหม่ระหว่างแช่ (ข้อมูลอัปเดตสด) ได้ฟังก์ชันชุดใหม่
// ถ้าเก็บไว้ในแต่ละชุด ชุดใหม่จะยกเลิกตัวจับเวลาของชุดเก่าไม่ได้ → เมนูเปิดเองหลังยกนิ้วไปแล้ว
let timer = 0;
let press = null;
let fired = 0;

export function longPressProps(onLongPress) {
  const release = (el) => {
    clearTimeout(timer);
    timer = 0;
    if (!el) return;
    el.style.transition = "transform .18s ease-out";
    el.style.transform = "";
    setTimeout(() => { if (!timer) el.style.transition = ""; }, 200);
  };
  const cancel = () => {
    const p = press;
    press = null;
    release(p?.el);
    if (p?.el) delete p.el.dataset.longPressed;
  };

  return {
    onTouchStart: (e) => {
      if (e.touches.length !== 1 || !coarse()) { cancel(); return; }
      const t = e.touches[0];
      const el = e.currentTarget;
      cancel();
      press = { el, x: t.clientX, y: t.clientY, cb: onLongPress };
      // ยุบลงช้าๆ ตลอดช่วงแช่ — เริ่มหลัง 120ms (แตะธรรมดาไม่เห็นการ์ดขยับ)
      el.style.transition = `transform ${HOLD_MS - 120}ms cubic-bezier(.2,0,0,1) 120ms`;
      el.style.transform = "scale(.98)";
      timer = setTimeout(() => {
        timer = 0;
        if (!press) return;
        press.el.dataset.longPressed = "1";
        release(press.el);
        try { navigator.vibrate?.(12); } catch { /* ไม่รองรับ */ }
        press.cb(press.el); // ⚠️ เปิดเมนูก่อน แล้วค่อยเริ่มกันคลิก — ไม่งั้นตัวกันไปกันคลิกปุ่ม ⋮ ที่สั่งเองด้วย
        fired = Date.now();
      }, HOLD_MS);
    },
    onTouchMove: (e) => {
      if (!press) return;
      const t = e.touches[0];
      if (Math.abs(t.clientX - press.x) > SLOP || Math.abs(t.clientY - press.y) > SLOP) {
        if (press.el.dataset.longPressed) return; // เปิดเมนูไปแล้ว — รอยกนิ้ว
        cancel();
      }
    },
    onTouchEnd: (e) => {
      // 🐛 (23 ธ.ค. 2569) เมนูแบบแผ่นล่างขึ้นมาใต้นิ้วพอดี — ยกนิ้วแล้วเบราว์เซอร์ส่ง click ไปโดนคำสั่งในเมนูทันที → ไม่ให้เกิด click
      if (press?.el.dataset.longPressed && e.cancelable) e.preventDefault();
      cancel();
    },
    onTouchCancel: cancel,
    // เมนูของระบบ (คัดลอก/เลือกข้อความ/บันทึกรูป) จากการกดแช่ — ใช้เมนูของเราแทน
    onContextMenu: (e) => { if (coarse()) e.preventDefault(); },
    // ยกนิ้วหลังเปิดเมนู = เบราว์เซอร์ส่ง click ตามมา → ไม่ให้ไปเปิดรายละเอียดงาน
    onClickCapture: (e) => {
      if (Date.now() - fired < 700) { e.preventDefault(); e.stopPropagation(); fired = 0; }
    },
  };
}

/** สไตล์ที่การ์ดกดแช่ได้ควรมี — ไม่ให้ระบบขึ้นแถบเลือกข้อความ/ไฮไลต์ตอนกดแช่ (มือถือเท่านั้น) */
export const LONG_PRESS_SX = {
  "@media (pointer: coarse)": { WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" },
};
