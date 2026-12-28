/**
 * longPress — กดค้างบนมือถือ = เปิดคำสั่งของรายการ ตัวเดียวทั้งแอป (28 ธ.ค. 2569 รวมจากที่แยกกันเขียน 5 แบบ)
 *   ผู้ใช้: "การแตะค้างดูไม่สมูท ไวไปนิด และการสั่นเด้ง 2 ที"
 *   • เปิดที่ 0.5 วินาที (0.38 · 0.43 · 0.47 ผู้ใช้ลองแล้ว = ไวไป · รอสัญญาณเครื่องอย่างเดียว = ช้าไปนิดเดียว) หรือเมื่อเครื่องส่งสัญญาณกดค้าง (contextmenu) แล้วแต่อย่างไหนมาก่อน
 *     Android สั่นให้เอง 1 ที ⚠️ ห้ามสั่ง navigator.vibrate ที่นี่ — จะสั่นซ้ำเป็น 2 ที
 *   • สัญญาณของเครื่องที่ตามมาหลังเปิดแล้ว ตกลงบนเมนูที่เพิ่งขึ้น → กันไว้ ไม่ให้ขึ้นเมนูของเบราว์เซอร์ซ้อน
 *   • ระหว่างค้าง การ์ดยุบลงช้าๆ แล้วเด้งกลับตอนเปิด · เลื่อนนิ้วเกิน 10px = กำลังเลื่อนหน้า ไม่นับ
 *   • กดค้างแล้วไม่นับเป็นแตะ · แผ่นที่เปิดซ้อนจากการ์ด (portal) ไม่นับ · ติด [data-long-pressed] ให้ swipePaging รู้
 * ใช้: <Box {...longPressProps((el, { target, point }) => เปิดเมนู(el))} sx={LONG_PRESS_SX}> · จอคอม = คลิกขวา
 */
export const HOLD_MS = 500;
const SLOP = 10;

// กดค้างได้ทีละจุด → เก็บไว้ที่เดียว การ์ดวาดใหม่ระหว่างค้างก็ยังยกเลิกได้
const press = { timer: 0, fired: false, x: 0, y: 0, el: null, target: null, sink: null };
const hush = (e) => { e.preventDefault(); e.stopPropagation(); };
const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
/** เริ่มหลัง 130ms — แตะธรรมดาไม่เห็นการ์ดขยับ */
const sink = (el) => { press.sink = still() ? null : el.animate?.([{ transform: "scale(1)" }, { transform: "scale(.975)" }], { duration: 370, delay: 130, easing: "cubic-bezier(.3,0,.3,1)", fill: "forwards" }) || null; };
const rise = () => {
  if (!press.sink) return;
  const at = getComputedStyle(press.el).transform;
  press.sink.cancel(); press.sink = null;
  if (at && at !== "none") press.el.animate([{ transform: at }, { transform: "scale(1)" }], { duration: 280, easing: "cubic-bezier(.32,.72,0,1)" });
};

export function longPressProps(onLongPress) {
  const own = (e) => e.currentTarget.contains(e.target);
  const clear = () => { clearTimeout(press.timer); press.timer = 0; rise(); };
  const fire = (el, at) => {
    clearTimeout(press.timer); press.timer = 0;
    setTimeout(rise, 160); // เมนูรับช่วงต่อจากการ์ดที่ยุบอยู่ก่อน แล้วการ์ดค่อยคืนตัว (เดิมคืนตัวก่อน = เห็นสะดุดสองจังหวะ)
    press.fired = true;
    if (press.el) document.addEventListener("contextmenu", hush, true);
    if (press.el) press.el.dataset.longPressed = "1";
    onLongPress(el, at || { target: press.target, point: { x: press.x, y: press.y } });
  };
  const lift = () => { if (press.fired) { clearTimeout(press.timer); press.timer = 0; } else clear(); setTimeout(() => document.removeEventListener("contextmenu", hush, true), 60); if (press.el) delete press.el.dataset.longPressed; setTimeout(() => { if (!press.timer) press.fired = false; }, 400); };
  return {
    onTouchStart: (e) => {
      clear(); press.fired = false;
      if (press.el) delete press.el.dataset.longPressed;
      press.el = null;
      if (!own(e) || e.touches.length > 1) return;
      const t = e.touches[0];
      const el = e.currentTarget;
      Object.assign(press, { el, target: e.target, x: t.clientX, y: t.clientY });
      sink(el);
      press.timer = setTimeout(() => fire(el), HOLD_MS);
    },
    onTouchMove: (e) => { const t = e.touches[0]; if (press.timer && (Math.abs(t.clientX - press.x) > SLOP || Math.abs(t.clientY - press.y) > SLOP)) clear(); },
    // แผ่นเปิดใต้นิ้วพอดี — ยกนิ้วแล้วเบราว์เซอร์ส่ง click ไปโดนคำสั่งในแผ่น → กันไว้ตรงนี้
    onTouchEnd: (e) => { if (press.fired && own(e) && e.cancelable) e.preventDefault(); lift(); },
    onTouchCancel: lift,
    onContextMenu: (e) => { if (!own(e)) return; e.preventDefault(); if (!press.fired) fire(e.currentTarget, { target: e.target, point: { x: e.clientX, y: e.clientY } }); if (!press.el) press.fired = false; },
    onClickCapture: (e) => { if (press.fired && own(e)) { press.fired = false; e.stopPropagation(); e.preventDefault(); } },
  };
}

/** คู่กับ longPressProps — ไม่ให้ระบบขึ้นแถบเลือกข้อความตอนกดค้าง (มือถือเท่านั้น) */
export const LONG_PRESS_SX = {
  "@media (pointer: coarse)": { WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" },
};
