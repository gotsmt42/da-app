/**
 * useBackToClose — ปุ่มย้อนกลับของมือถือ/เบราว์เซอร์ = ปิดหน้าต่างนี้ (เหมือนกด ✕) ไม่ออกจากหน้าที่เปิดมา
 *
 * ✅ (29 ธ.ค. 2569 ผู้ใช้: "เปิดไฟล์พวกนี้แล้วกดย้อนกลับ ให้กลับไปหน้าที่เปิดมาก่อนหน้า ไม่ใช่กลับออกมาเลย · เหมือนกดปิดรูปหรือไฟล์เฉยๆ")
 *    เปิด = วางหมุดใน history 1 ขั้น · กดกลับ = หมุดหลุด → ปิด · ปิดด้วยวิธีอื่น (✕ / ลากลง / Esc) = ถอนหมุดเอง ไม่เหลือขั้นค้าง
 *    เปิดซ้อนกันได้ — ปิดทีละชั้นจากบนสุด
 * ⚠️ หมุดคัดลอก state เดิมของ react-router ไว้ด้วย (แบบเดียวกับ useLeaveGuard) — ที่อยู่หน้าไม่เปลี่ยน
 * ⚠️ วาง/ถอนใน setTimeout: ถ้าปิดแล้วพาไปหน้าอื่นทันที หน้าใหม่ไม่มีหมุด จึงไม่ถอยกลับผิดหน้า (และ StrictMode ไม่วางซ้ำ)
 */
import { useEffect, useRef } from "react";

const MARK = "ttBackClose";
const stack = [];       // หน้าต่างที่เปิดอยู่ ล่าง → บน
let timer = null;
let undoing = null;     // กำลังถอนหมุดเอง — popstate ที่ตามมาไม่ใช่การกดกลับของผู้ใช้

const depth = () => Number(window.history.state?.[MARK]) || 0;

function sync() {
  timer = null;
  if (undoing) return; // เสร็จแล้ว popstate จะเรียกใหม่
  const now = depth();
  for (let d = now + 1; d <= stack.length; d += 1) window.history.pushState({ ...(window.history.state || {}), [MARK]: d }, "");
  if (now > stack.length) {
    undoing = setTimeout(() => { undoing = null; }, 800); // กันค้างถ้าเบราว์เซอร์ไม่ส่ง popstate
    window.history.go(stack.length - now);
  }
}
const later = () => { if (!timer) timer = setTimeout(sync, 0); };

function onPop() {
  if (undoing) { clearTimeout(undoing); undoing = null; later(); return; }
  const now = depth();
  while (stack.length > now) {
    const top = stack[stack.length - 1];
    if (top.close() === false) { later(); return; } // กำลังทำงานอยู่ ปิดไม่ได้ → วางหมุดคืน
    if (stack[stack.length - 1] === top) stack.pop();
  }
}

/** @param {boolean} open @param {() => (void|false)} onClose ฟังก์ชันเดียวกับปุ่ม ✕ · คืน false = ตอนนี้ปิดไม่ได้ (เช่น กำลังส่ง) */
export default function useBackToClose(open, onClose) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    const me = { close: () => close.current?.() };
    if (!stack.length) window.addEventListener("popstate", onPop); // ตัวเดิมซ้ำ = เบราว์เซอร์ไม่เพิ่มให้
    stack.push(me);
    later();
    return () => {
      const i = stack.indexOf(me);
      if (i >= 0) { stack.splice(i, 1); later(); }
    };
  }, [open]);
}
